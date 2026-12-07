"""Deterministic, AI-free loader for the checked-in bank demo workspace."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.department import Department
from app.models.evidence import Evidence
from app.models.map import MAP
from app.models.obligation import Obligation
from app.models.regulation import Regulation
from app.models.regulation_version import RegulationVersion
from app.models.user import User
from app.schemas.demo import FastDemoSeedResult
from app.services.auth_service import pwd_context

SEED_DIR = Path(__file__).resolve().parents[2] / "seed" / "bank-demo"
DEMO_BANK_ID = "pravah-demo-bank"
DEMO_ENTITY_ID = "pravah-demo-bank-main"


class FastDemoFixtureError(ValueError):
    pass


@dataclass(frozen=True)
class FastDemoFixture:
    regulations: list[str]
    clauses: dict[str, list[dict]]
    maps: list[dict]
    users: list[dict]
    departments: list[str]

    @property
    def evidence_count(self) -> int:
        return sum(bool(item.get("evidence_file")) for item in self.maps)


def load_fast_demo_fixture() -> FastDemoFixture:
    try:
        manifest = json.loads((SEED_DIR / "bank-demo.json").read_text())
        bank = json.loads((SEED_DIR / "bank.json").read_text())
        clauses = json.loads((SEED_DIR / "regulations" / "clauses.json").read_text())
        maps = json.loads((SEED_DIR / "maps.json").read_text())
    except (OSError, json.JSONDecodeError) as exc:
        raise FastDemoFixtureError(f"Unable to load bank-demo fixture: {exc}") from exc
    manifest_regulations = manifest.get("regulations")
    if not isinstance(manifest_regulations, list) or not manifest_regulations:
        raise FastDemoFixtureError("bank-demo fixture has no regulations")
    # The manifest retains three BoM PDFs for the optional, AI-backed demo.
    # They intentionally have no pre-generated clauses or MAPs, so omit them
    # from the direct-seed workspace rather than invoking the slow pipeline.
    mapped_regulations = {item.get("reg") for item in maps}
    regulations = [slug for slug in manifest_regulations if slug in clauses and slug in mapped_regulations]
    if not regulations:
        raise FastDemoFixtureError("bank-demo fixture has no complete seeded regulations")
    for item in maps:
        if item.get("reg") not in regulations or not item.get("description"):
            raise FastDemoFixtureError("maps fixture contains an invalid regulation or description")
        if item.get("evidence_file") and not (SEED_DIR / item["evidence_file"]).is_file():
            raise FastDemoFixtureError(f"missing evidence file {item['evidence_file']}")
    return FastDemoFixture(regulations, clauses, maps, bank.get("users", []), bank.get("departments", []))


async def _one_or_none(session: AsyncSession, model, *criteria):
    return (await session.execute(select(model).where(*criteria))).scalar_one_or_none()


async def seed_fast_demo(session: AsyncSession, actor: User) -> FastDemoSeedResult:
    fixture = load_fast_demo_fixture()  # validate before changing the database
    actor_id = str(actor.id)
    created_any = False
    departments: dict[str, Department] = {}
    for name in fixture.departments:
        department = await _one_or_none(session, Department, Department.name == name)
        if not department:
            department = Department(name=name)
            session.add(department)
            created_any = True
            await session.flush()
        departments[name] = department
    for user_data in fixture.users:
        if not await _one_or_none(session, User, User.email == user_data["email"]):
            session.add(User(email=user_data["email"], role=user_data["role"], is_active=True,
                             hashed_password=pwd_context.hash("Demobank@123")))
            created_any = True
    await session.flush()

    regulations: dict[str, Regulation] = {}
    versions: dict[str, RegulationVersion] = {}
    for slug in fixture.regulations:
        reg = await _one_or_none(session, Regulation, Regulation.source_pdf_url == f"seed://bank-demo/{slug}.pdf")
        if not reg:
            reg = Regulation(title=slug.replace("-", " ").title(), source_pdf_url=f"seed://bank-demo/{slug}.pdf",
                             summary=f"Prebuilt demo data for {slug}.", status="Review", created_by=actor.id,
                             bank_id=DEMO_BANK_ID, legal_entity_id=DEMO_ENTITY_ID)
            session.add(reg)
            created_any = True
            await session.flush()
        regulations[slug] = reg
        version = await _one_or_none(session, RegulationVersion, RegulationVersion.regulation_id == reg.id,
                                     RegulationVersion.version_number == 1)
        if not version:
            version = RegulationVersion(regulation_id=reg.id, version_number=1, status="seeded",
                                        bank_id=DEMO_BANK_ID, legal_entity_id=DEMO_ENTITY_ID)
            session.add(version)
            created_any = True
            await session.flush()
        versions[slug] = version
        for clause in fixture.clauses[slug]:
            exists = await _one_or_none(session, Obligation, Obligation.regulation_version_id == version.id,
                                        Obligation.clause_id == clause["id"])
            if not exists:
                session.add(Obligation(regulation_version_id=version.id, clause_id=clause["id"], quote=clause["text"],
                    obligation_text=clause["text"], status="APPROVED", bank_id=DEMO_BANK_ID,
                    legal_entity_id=DEMO_ENTITY_ID, created_by=actor_id))
                created_any = True
    await session.flush()

    map_count = evidence_count = 0
    for item in fixture.maps:
        reg = regulations[item["reg"]]
        task = await _one_or_none(session, MAP, MAP.regulation_id == reg.id, MAP.description == item["description"])
        if not task:
            task = MAP(regulation_id=reg.id, owner_department_id=departments[item["dept"]].id,
                       description=item["description"], status=item["status"], approval_state=item["approval_state"],
                       source_clauses=[item["clause"]], evidence_required=item.get("evidence_required"),
                       estimated_days=item.get("estimated_days"), bank_id=DEMO_BANK_ID, legal_entity_id=DEMO_ENTITY_ID)
            session.add(task)
            created_any = True
            await session.flush()
        map_count += 1
        if item.get("evidence_file"):
            file_name = Path(item["evidence_file"]).name
            evidence = await _one_or_none(session, Evidence, Evidence.map_id == task.id, Evidence.file_name == file_name)
            if not evidence:
                session.add(Evidence(map_id=task.id, file_url=f"seed://bank-demo/{item['evidence_file']}",
                    file_name=file_name, uploaded_by=actor.id, bank_id=DEMO_BANK_ID, legal_entity_id=DEMO_ENTITY_ID,
                    source_system="bank-demo-fixture", assessment_decision="APPROVED"))
                created_any = True
            evidence_count += 1
    await session.commit()
    return FastDemoSeedResult(regulation_count=len(regulations), map_count=map_count, evidence_count=evidence_count,
        first_regulation_id=regulations[fixture.regulations[0]].id, already_seeded=not created_any)
