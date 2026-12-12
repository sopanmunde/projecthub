"""Pydantic v2 request and response schemas for ProjectHub API."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str
    status: str
    roles: list[str] = []
    primary_role: str | None = None
    department_id: uuid.UUID | None = None
    department_name: str | None = None
    phone: str | None = None
    is_email_verified: bool = False
    group_id: uuid.UUID | None = None
    group_name: str | None = None
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class RegisterStudentRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    department_id: uuid.UUID | None = None
    roll_number: str | None = Field(default=None, max_length=64)
    phone: str | None = Field(default=None, max_length=32)


class RequestElevatedAccountRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    requested_role: str = Field(pattern="^(FACULTY|PRINCIPAL|HOD|COORDINATOR)$")
    department_id: uuid.UUID | None = None
    phone: str | None = Field(default=None, max_length=32)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class AdminCreateUserRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    role: str
    status: str = "ACTIVE"
    department_id: uuid.UUID | None = None
    roll_number: str | None = Field(default=None, max_length=64)
    phone: str | None = Field(default=None, max_length=32)
    is_primary: bool = True


class AdminUpdateUserRequest(BaseModel):
    status: str | None = None
    department_id: uuid.UUID | None = None
    role: str | None = None
    is_primary: bool | None = None


class DepartmentCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    code: str = Field(min_length=2, max_length=32)


class DepartmentPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    code: str
    created_at: datetime


class AcademicYearCreateRequest(BaseModel):
    name: str = Field(min_length=4, max_length=32)
    is_active: bool = True


class AcademicYearPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    is_active: bool
    created_at: datetime


class BatchCreateRequest(BaseModel):
    department_id: uuid.UUID
    academic_year_id: uuid.UUID
    name: str = Field(min_length=1, max_length=64)
    semester: str | None = Field(default=None, max_length=32)


class BatchPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    department_id: uuid.UUID
    academic_year_id: uuid.UUID
    name: str
    semester: str | None = None
    created_at: datetime


class GroupMemberPublic(BaseModel):
    id: uuid.UUID
    group_id: uuid.UUID
    user_id: uuid.UUID | None = None
    first_name: str = ""
    last_name: str = ""
    roll_no: str = ""
    email: str = ""
    contact: str = ""
    is_leader: bool
    created_at: datetime


class ProjectPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    group_name: str | None = None
    title: str
    abstract: str
    domain: str | None = None
    status: str
    guide_approved_by: uuid.UUID | None = None
    hod_approved_by: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime




class BulkUserImportRequest(BaseModel):
    csv_text: str = Field(min_length=1)
class ProjectCreateRequest(BaseModel):
    group_id: uuid.UUID | None = None
    title: str = Field(min_length=5, max_length=200)
    abstract: str = Field(min_length=20)
    domain: str | None = Field(default=None, max_length=120)


class ProjectUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=5, max_length=200)
    abstract: str | None = Field(default=None, min_length=20)
    domain: str | None = Field(default=None, max_length=120)


class ProjectReviewRequest(BaseModel):
    status: str
    review_notes: str | None = Field(default=None, max_length=2000)


class GuideAllocationPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    faculty_id: uuid.UUID
    faculty_name: str | None = None
    is_primary: bool
    approved_by_hod: bool
    created_at: datetime


class GroupPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    join_code: str
    department_id: uuid.UUID | None = None
    batch_id: uuid.UUID | None = None
    status: str
    max_members: int
    leader_id: uuid.UUID | None = None
    members: list[GroupMemberPublic] = []
    projects: list[ProjectPublic] = []
    guide_allocations: list[GuideAllocationPublic] = []
    created_at: datetime


class GroupCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    department_id: uuid.UUID | None = None
    batch_id: uuid.UUID | None = None
    max_members: int = Field(default=4, ge=1, le=4)


class GroupJoinRequest(BaseModel):
    join_code: str = Field(min_length=4, max_length=16)


class AuditLogPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    actor_id: uuid.UUID | None = None
    action: str
    target_type: str
    target_id: str
    details: str | None = None
    old_value: dict | None = None
    new_value: dict | None = None
    created_at: datetime


class StatusBreakdownItem(BaseModel):
    status: str
    count: int


class TrendPoint(BaseModel):
    period: str
    submissions: int
    approvals: int


class DashboardSummaryResponse(BaseModel):
    role: str
    total_users: int
    pending_approvals: int
    total_groups: int
    total_projects: int
    submitted_projects: int
    approved_projects: int
    approval_rate: float
    status_breakdown: list[StatusBreakdownItem]
    trend: list[TrendPoint]
    recent_projects: list[ProjectPublic]
    groups: list[GroupPublic]
    mentors: list[UserPublic]

class GroupUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    department_id: uuid.UUID | None = None
    batch_id: uuid.UUID | None = None
    max_members: int | None = Field(default=None, ge=1, le=4)

class AssignMentorRequest(BaseModel):
    faculty_id: uuid.UUID
    is_primary: bool = True


class MemberCreateRequest(BaseModel):
    first_name: str = Field(min_length=1, max_length=64)
    last_name: str = Field(min_length=1, max_length=64)
    roll_no: str = Field(min_length=1, max_length=64)
    email: EmailStr
    contact: str = Field(default="", max_length=32)
