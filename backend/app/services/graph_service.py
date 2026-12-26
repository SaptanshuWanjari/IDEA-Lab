import json
import logging
import re
from typing import Literal

from app.config import settings
from app.graph.client import GraphClient
from app.llm.client import LLMClient
from app.schemas.document import DocumentStructure
from neo4j.exceptions import ConstraintError

logger = logging.getLogger(__name__)

RelationType = Literal["REQUIRES", "AMENDS", "DEFINES"]
VALID_RELATIONS = {"REQUIRES", "AMENDS", "DEFINES"}

_RELATION_EXAMPLE = json.dumps([{"source": "clause-id-1", "target": "clause-id-2", "type": "REQUIRES"}])

RELATION_PROMPT = f"""You are a legal-document parser. Given the regulation title and clauses, identify directed semantic relations between clauses.

Allowed relation types: REQUIRES, AMENDS, DEFINES.

Return a JSON array of objects like:
{_RELATION_EXAMPLE}

Title: {{title}}
Clauses:
{{clauses}}

Return only the JSON array."""


class GraphService:
    def __init__(self, client: GraphClient):
        self.client = client

    def _run_safe(self, query: str, params: dict):
        """Run a query, re-raising constraint errors and logging other failures."""
        try:
            self.client.run(query, params)
        except ConstraintError:
            raise
        except Exception as e:
            msg = str(e).lower()
            if "constraint" in msg or "already exists" in msg:
                raise
            logger.warning("Graph query failed (continuing): %s", e)

    def ingest_regulation(
        self,
        regulation_id: str,
        title: str,
        document: DocumentStructure,
        *,
        source_version_id: str | None = None,
        bank_id: str | None = None,
        legal_entity_id: str | None = None,
        regulation_version_id: str | None = None,
        classification: str | None = None,
    ):
        # Constraint violations must surface (never swallowed): MERGE-based
        # writes are idempotent, so a constraint error indicates real
        # corruption that reconciliation must report.
        if source_version_id is not None:
            self._run_safe(
                "MERGE (sv:SourceVersion {id: $id}) "
                "SET sv.regulation_id = $reg_id, sv.bank_id = $bank_id, "
                "sv.legal_entity_id = $legal_entity_id, "
                "sv.regulation_version_id = $regulation_version_id",
                {
                    "id": source_version_id,
                    "reg_id": regulation_id,
                    "bank_id": bank_id,
                    "legal_entity_id": legal_entity_id,
                    "regulation_version_id": regulation_version_id or source_version_id,
                },
            )
        else:
            self._run_safe(
                """
                MERGE (r:Regulation {id: $reg_id})
                SET r.title = $title
                """,
                {"reg_id": regulation_id, "title": title},
            )
        clause_ids = {c.id for c in document.clauses}
        for clause in document.clauses:
            clause_id = f"{regulation_id}-{clause.id}"
            params = {
                "clause_id": clause_id,
                "text": clause.text,
                "section": clause.section,
                "reg_id": regulation_id,
                "bank_id": bank_id,
                "legal_entity_id": legal_entity_id,
                "regulation_version_id": regulation_version_id or source_version_id,
                "classification": classification,
                "source_version_id": source_version_id,
            }
            if source_version_id is not None:
                self._run_safe(
                    """
                    MATCH (sv:SourceVersion {id: $source_version_id})
                    MERGE (c:Clause {id: $clause_id})
                    SET c.text = $text, c.section = $section, c.regulation_id = $reg_id,
                        c.bank_id = $bank_id, c.legal_entity_id = $legal_entity_id,
                        c.regulation_version_id = $regulation_version_id,
                        c.classification = $classification,
                        c.source_version_id = $source_version_id
                    MERGE (sv)-[:CONTAINS]->(c)
                    """,
                    params,
                )
            else:
                self._run_safe(
                    """
                    MATCH (r:Regulation {id: $reg_id})
                    MERGE (c:Clause {id: $clause_id})
                    SET c.text = $text, c.section = $section, c.regulation_id = $reg_id
                    MERGE (r)-[:CONTAINS]->(c)
                    """,
                    params,
                )

        try:
            relations = self._extract_relations(title, document)
        except Exception as e:
            logger.warning("Relation extraction failed for regulation %s: %s", regulation_id, e)
            relations = []

        for rel in relations:
            source_id = rel.get("source")
            target_id = rel.get("target")
            rel_type = rel.get("type", "REQUIRES")
            if source_id not in clause_ids or target_id not in clause_ids:
                continue
            if rel_type not in VALID_RELATIONS:
                continue
            source = f"{regulation_id}-{source_id}"
            target = f"{regulation_id}-{target_id}"
            self._write_relation(source, target, rel_type)

    def _write_relation(self, source: str, target: str, rel_type: RelationType):
        # MATCH both endpoints first: never fabricate phantom Clause nodes
        # via bare MERGE, and never swallow constraint errors.
        queries = {
            "REQUIRES": "MATCH (a:Clause {id: $source}) MATCH (b:Clause {id: $target}) MERGE (a)-[:REQUIRES]->(b)",
            "AMENDS": "MATCH (a:Clause {id: $source}) MATCH (b:Clause {id: $target}) MERGE (a)-[:AMENDS]->(b)",
            "DEFINES": "MATCH (a:Clause {id: $source}) MATCH (b:Clause {id: $target}) MERGE (a)-[:DEFINES]->(b)",
        }
        self._run_safe(queries[rel_type], {"source": source, "target": target})

    def _extract_relations(self, title: str, document: DocumentStructure) -> list[dict]:
        if not document.clauses:
            return []

        relations = []
        try:
            clauses_text = "\n".join(f"{c.id}: {c.text}" for c in document.clauses)
            llm = LLMClient()
            response = llm.chat(
                [
                    {"role": "system", "content": "Return only a valid JSON array."},
                    {"role": "user", "content": RELATION_PROMPT.replace("{title}", title).replace("{clauses}", clauses_text)},
                ],
                temperature=0.0,
                max_tokens=settings.ollama_relation_max_tokens,
            )
            relations = self._parse_relations(response)
        except Exception as e:
            logger.warning("LLM relation extraction failed, using heuristic extraction: %s", e)

        if not relations:
            relations = self._heuristic_relations(document)

        return relations

    def _heuristic_relations(self, document: DocumentStructure) -> list[dict]:
        relations = []
        clause_ids = {c.id for c in document.clauses}
        ref_pattern = re.compile(
            r"(?:clause|section|paragraph|para|direction)\s+([0-9]+(?:\.[0-9]+)*)",
            re.IGNORECASE,
        )

        for c in document.clauses:
            text_lower = c.text.lower()
            matches = ref_pattern.findall(c.text)
            for target_id in matches:
                if target_id in clause_ids and target_id != c.id:
                    rel_type = "REQUIRES"
                    if any(w in text_lower for w in ["amend", "supersede", "substitute", "replace"]):
                        rel_type = "AMENDS"
                    elif any(w in text_lower for w in ["define", "meaning of", "as defined"]):
                        rel_type = "DEFINES"
                    relations.append({"source": c.id, "target": target_id, "type": rel_type})

        # If sparse references, link sequential subclauses within document
        if not relations and len(document.clauses) > 1:
            for i in range(len(document.clauses) - 1):
                c1 = document.clauses[i]
                c2 = document.clauses[i + 1]
                relations.append({"source": c2.id, "target": c1.id, "type": "REQUIRES"})

        return relations

    def _parse_relations(self, content: str) -> list[dict]:
        match = re.search(r"\[.*\]", content, re.DOTALL)
        if not match:
            return []
        try:
            data = json.loads(match.group(0))
            if not isinstance(data, list):
                return []
            return [r for r in data if isinstance(r, dict)]
        except Exception:
            logger.warning("Failed to parse relations JSON: %s", content[:200])
            return []
