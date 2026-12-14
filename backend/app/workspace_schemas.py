"""Pydantic schemas for College Project System workspace services."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class NextDeadlineSummary(BaseModel):
    title: str
    due_at: datetime
    kind: str  # "MILESTONE" | "REVIEW" | "TASK"


class DepartmentComparisonItem(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    hod_names: list[str]
    total_groups: int
    total_projects: int
    overdue_milestones: int
    locked_results: int
    published_results: int
    projects_by_stage: dict[str, int]


class WorkspaceOverviewOut(BaseModel):
    user_id: uuid.UUID
    full_name: str
    primary_role: str | None
    roles: list[str]
    department_id: uuid.UUID | None
    department_name: str | None
    batch_id: uuid.UUID | None
    batch_name: str | None
    unread_notifications: int

    user_role_counts: dict[str, int]
    total_users: int
    total_departments: int
    active_batches_count: int
    active_academic_year: str | None

    total_projects: int
    projects_by_status: dict[str, int]
    results_awaiting_publish: int
    marks_to_lock_count: int
    topics_to_approve_count: int
    guides_to_approve_count: int
    overdue_milestones_count: int
    groups_to_approve_count: int
    groups_without_guide_count: int
    upcoming_reviews_count: int
    pending_review_approvals_count: int

    faculty_my_groups_count: int
    faculty_waiting_review_count: int
    faculty_overdue_milestones_count: int

    student_project_status: str | None
    student_next_step: str
    student_open_tasks_count: int
    student_next_deadline: NextDeadlineSummary | None

    departments_summary: list[DepartmentComparisonItem]


class TaskOut(BaseModel):
    id: uuid.UUID
    milestone_id: uuid.UUID
    title: str
    status: str
    assigned_to: uuid.UUID | None
    assigned_to_name: str | None
    due_date: datetime | None
    notes: str | None
    created_at: datetime


class TaskCreateIn(BaseModel):
    milestone_id: uuid.UUID
    title: str = Field(min_length=2, max_length=200)
    assigned_to: uuid.UUID | None = None
    due_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=1000)


class TaskUpdateIn(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    status: str | None = None
    assigned_to: uuid.UUID | None = None
    due_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=1000)


class MilestoneOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_title: str
    group_id: uuid.UUID
    group_name: str
    title: str
    description: str | None
    due_date: datetime | None
    status: str
    is_overdue: bool
    approved_by: uuid.UUID | None
    approved_by_name: str | None
    review_notes: str | None
    created_at: datetime
    tasks: list[TaskOut]


class MilestoneCreateIn(BaseModel):
    project_id: uuid.UUID
    title: str = Field(min_length=2, max_length=200)
    description: str | None = None
    due_date: datetime | None = None


class MilestoneUpdateIn(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    due_date: datetime | None = None
    status: str | None = None
    review_notes: str | None = None


class SubmissionOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_title: str
    group_id: uuid.UUID
    group_name: str
    milestone_id: uuid.UUID | None
    milestone_title: str | None
    submitted_by: uuid.UUID
    submitted_by_name: str | None
    file_name: str
    file_path: str
    version: int
    status: str
    notes: str | None
    created_at: datetime


class SubmissionCreateIn(BaseModel):
    project_id: uuid.UUID
    milestone_id: uuid.UUID | None = None
    file_name: str = Field(min_length=2, max_length=255)
    file_path: str | None = Field(default=None, max_length=512)
    notes: str | None = Field(default=None, max_length=1000)


class SubmissionReviewIn(BaseModel):
    status: str  # APPROVED | RETURNED
    notes: str | None = Field(default=None, max_length=1000)


class FacultyOptionOut(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str


class CoordinatorBatchOut(BaseModel):
    batch_id: uuid.UUID
    batch_name: str
    semester: str | None
    academic_year_name: str
    department_id: uuid.UUID
    department_name: str
    coordinator_id: uuid.UUID | None
    coordinator_name: str | None
    coordinator_email: str | None
    eligible_faculty: list[FacultyOptionOut]


class CoordinatorAssignIn(BaseModel):
    batch_id: uuid.UUID
    coordinator_id: uuid.UUID


class ReviewOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_title: str
    group_id: uuid.UUID
    group_name: str
    department_id: uuid.UUID | None
    title: str | None
    scheduled_at: datetime | None
    panel: str | None
    room: str | None
    status: str
    approved_by_hod: bool
    notes: str | None
    created_at: datetime


class ReviewCreateIn(BaseModel):
    project_id: uuid.UUID
    title: str = Field(min_length=2, max_length=120)
    scheduled_at: datetime
    panel: str = Field(min_length=2, max_length=255)
    room: str = Field(min_length=1, max_length=120)
    notes: str | None = None


class ReviewUpdateIn(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=120)
    scheduled_at: datetime | None = None
    panel: str | None = Field(default=None, max_length=255)
    room: str | None = Field(default=None, max_length=120)
    status: str | None = None
    notes: str | None = None


class RubricTemplateOut(BaseModel):
    id: uuid.UUID
    department_id: uuid.UUID | None
    department_name: str | None
    name: str
    criteria: dict[str, int]
    max_total: int
    created_at: datetime


class RubricTemplateIn(BaseModel):
    department_id: uuid.UUID | None = None
    name: str = Field(min_length=2, max_length=120)
    criteria: dict[str, int]


class EvaluationEntryOut(BaseModel):
    id: uuid.UUID
    review_id: uuid.UUID
    evaluator_id: uuid.UUID
    evaluator_name: str | None
    rubric_id: uuid.UUID | None
    marks: dict[str, int]
    total: int
    created_at: datetime


class EvaluationCreateIn(BaseModel):
    project_id: uuid.UUID
    review_id: uuid.UUID | None = None
    rubric_id: uuid.UUID | None = None
    marks: dict[str, int]
    remarks: str | None = None


class ProjectMarksOut(BaseModel):
    project_id: uuid.UUID
    project_title: str
    group_id: uuid.UUID
    group_name: str
    department_id: uuid.UUID | None
    department_name: str | None
    project_status: str
    rubric: RubricTemplateOut | None
    evaluations: list[EvaluationEntryOut]
    total_marks: int | None
    grade: str | None
    submitted_to_hod: bool
    locked_by_hod: bool
    remarks: str | None
    published_at: datetime | None
    marks_visible: bool


class MarksActionIn(BaseModel):
    remarks: str | None = None


class FeedbackOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_title: str
    group_name: str
    author_id: uuid.UUID
    author_name: str | None
    message: str
    created_at: datetime


class FeedbackCreateIn(BaseModel):
    project_id: uuid.UUID
    message: str = Field(min_length=2, max_length=2000)


class MeetingLogOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_title: str
    group_id: uuid.UUID
    group_name: str
    faculty_id: uuid.UUID
    faculty_name: str | None
    meeting_date: datetime
    summary: str
    action_items: str | None
    created_at: datetime


class MeetingLogCreateIn(BaseModel):
    project_id: uuid.UUID
    meeting_date: datetime | None = None
    summary: str = Field(min_length=2, max_length=2000)
    action_items: str | None = Field(default=None, max_length=1000)


class AnnouncementOut(BaseModel):
    id: uuid.UUID
    author_id: uuid.UUID | None
    author_name: str | None
    title: str
    body: str
    scope: str
    department_id: uuid.UUID | None
    department_name: str | None
    batch_id: uuid.UUID | None
    batch_name: str | None
    created_at: datetime


class AnnouncementCreateIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=3, max_length=4000)
    scope: str = "COLLEGE"
    department_id: uuid.UUID | None = None
    batch_id: uuid.UUID | None = None


class NotificationOut(BaseModel):
    id: uuid.UUID
    title: str
    body: str
    status: str
    created_at: datetime


class AnalyticsProjectRow(BaseModel):
    project_id: uuid.UUID
    title: str
    group_name: str
    department_name: str | None
    status: str
    total_marks: int | None
    grade: str | None
    locked_by_hod: bool
    published_at: datetime | None


class AnalyticsOut(BaseModel):
    total_projects: int
    published_count: int
    locked_count: int
    average_marks: float
    pass_rate: float
    status_breakdown: dict[str, int]
    department_metrics: list[DepartmentComparisonItem]
    rows: list[AnalyticsProjectRow]
