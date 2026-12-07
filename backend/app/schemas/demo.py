from uuid import UUID

from pydantic import BaseModel


class FastDemoSeedResult(BaseModel):
    regulation_count: int
    map_count: int
    evidence_count: int
    first_regulation_id: UUID
    already_seeded: bool
