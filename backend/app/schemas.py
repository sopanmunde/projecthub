"""Pydantic v2 request and response schemas for Prakalp API."""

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
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    user_id: uuid.UUID | None = None
    first_name: str = ""
    last_name: str = ""
    roll_no: str = ""
    email: str = ""
    contact: str = ""
    department_id: uuid.UUID | None = None
    department_name: str | None = None
    class_name: str | None = None
    semester: str | None = None
    section: str | None = None
    is_leader: bool
    created_at: datetime


class ProjectPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    group_name: str | None = None
    department_name: str | None = None
    title: str
    abstract: str
    domain: str | None = None
    preference_order: int = 1
    visibility: str = "PRIVATE"
    is_selected: bool = False
    pdf_file_name: str | None = None
    pdf_file_size: int | None = None
    pdf_uploaded_at: datetime | None = None
    duplicate_override_reason: str | None = None
    guide_decision: str | None = None
    guide_comment: str | None = None
    guide_reviewed_at: datetime | None = None
    hod_decision: str | None = None
    hod_comment: str | None = None
    hod_reviewed_at: datetime | None = None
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
    preference_order: int = Field(default=1, ge=1, le=3)
    visibility: str = Field(default="PRIVATE", pattern="^(PRIVATE|PUBLIC)$")


class ProjectUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=5, max_length=200)
    abstract: str | None = Field(default=None, min_length=20)
    domain: str | None = Field(default=None, max_length=120)
    preference_order: int | None = Field(default=None, ge=1, le=3)
    visibility: str | None = Field(default=None, pattern="^(PRIVATE|PUBLIC)$")


class ProjectReviewRequest(BaseModel):
    status: str
    review_notes: str | None = Field(default=None, max_length=2000)


class GuidePreferencePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    faculty_id: uuid.UUID
    faculty_name: str | None = None
    faculty_email: str | None = None
    department_name: str | None = None
    preference_order: int
    created_at: datetime


class WorkflowEventPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    project_id: uuid.UUID | None = None
    actor_id: uuid.UUID | None = None
    actor_name: str | None = None
    stage: str
    action: str
    comment: str | None = None
    created_at: datetime


class GuideAllocationPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    group_id: uuid.UUID
    faculty_id: uuid.UUID
    faculty_name: str | None = None
    reason: str | None = None
    is_primary: bool
    approved_by_hod: bool
    created_at: datetime


class GroupPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    registration_id: str | None = None
    group_number: str | None = None
    description: str | None = None
    join_code: str
    department_id: uuid.UUID | None = None
    department_name: str | None = None
    batch_id: uuid.UUID | None = None
    academic_year_id: uuid.UUID | None = None
    project_cycle_id: uuid.UUID | None = None
    class_name: str | None = None
    semester: str | None = None
    section: str | None = None
    status: str
    workflow_stage: str = "Draft"
    final_decision: str = "Pending"
    selected_proposal_id: uuid.UUID | None = None
    coordinator_comments: str | None = None
    hod_decision_reason: str | None = None
    submitted_at: datetime | None = None
    edit_deadline: datetime | None = None
    max_members: int
    leader_id: uuid.UUID | None = None
    members: list[GroupMemberPublic] = []
    projects: list[ProjectPublic] = []
    guide_allocations: list[GuideAllocationPublic] = []
    guide_preferences: list[GuidePreferencePublic] = []
    workflow_events: list[WorkflowEventPublic] = []
    created_at: datetime


class GroupCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    group_number: str | None = Field(default=None, max_length=32)
    description: str | None = Field(default=None, max_length=1000)
    department_id: uuid.UUID | None = None
    batch_id: uuid.UUID | None = None
    academic_year_id: uuid.UUID | None = None
    class_name: str | None = Field(default=None, max_length=32)
    semester: str | None = Field(default=None, max_length=16)
    section: str | None = Field(default=None, max_length=8)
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
    group_number: str | None = Field(default=None, max_length=32)
    description: str | None = Field(default=None, max_length=1000)
    department_id: uuid.UUID | None = None
    batch_id: uuid.UUID | None = None
    academic_year_id: uuid.UUID | None = None
    class_name: str | None = Field(default=None, max_length=32)
    semester: str | None = Field(default=None, max_length=16)
    section: str | None = Field(default=None, max_length=8)
    max_members: int | None = Field(default=None, ge=1, le=4)


class AssignMentorRequest(BaseModel):
    faculty_id: uuid.UUID
    is_primary: bool = True
    reason: str | None = Field(default=None, max_length=1000)


class MemberCreateRequest(BaseModel):
    first_name: str = Field(default="", max_length=64)
    last_name: str = Field(default="", max_length=64)
    roll_no: str = Field(default="", max_length=64)
    email: EmailStr | None = None
    user_id: uuid.UUID | None = None
    contact: str = Field(default="", max_length=32)
