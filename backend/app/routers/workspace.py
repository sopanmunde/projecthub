"""Workspace dashboard endpoints (dev stub).

Returns empty / minimal data so the frontend can run without a fully implemented
backend. Replace with real queries once the backend service layer is wired up.
"""

from __future__ import annotations

from typing import Any, List, Optional

from fastapi import APIRouter, Body, HTTPException, Path, Query, status
from pydantic import BaseModel

router = APIRouter(prefix="/workspace", tags=["workspace"])


# ---------------------------------------------------------------------------
# Schemas (minimal stubs - replace with real schemas from app.schemas)
# ---------------------------------------------------------------------------
class WorkspaceOverviewDto(BaseModel):
    total_users: int = 0
    total_departments: int = 0
    total_projects: int = 0
    active_batches_count: int = 0
    active_academic_year: Optional[str] = None
    user_role_counts: dict[str, int] = {}
    departments_summary: List[dict[str, Any]] = []
    projects_by_status: dict[str, int] = {}
    results_awaiting_publish: int = 0
    topics_to_approve_count: int = 0
    guides_to_approve_count: int = 0
    overdue_milestones_count: int = 0
    groups_to_approve_count: int = 0
    groups_without_guide_count: int = 0
    upcoming_reviews_count: int = 0
    faculty_my_groups_count: int = 0
    faculty_waiting_review_count: int = 0
    faculty_overdue_milestones_count: int = 0
    student_project_status: Optional[str] = None
    student_next_step: Optional[str] = None
    student_open_tasks_count: int = 0
    student_next_deadline: Optional[dict[str, Any]] = None
    pass_rate: float = 0.0
    average_marks: float = 0.0
    published_count: int = 0


class MilestoneDto(BaseModel):
    id: str
    group_id: str
    title: str
    status: str = "PENDING"
    due_date: Optional[str] = None


class SubmissionDto(BaseModel):
    id: str
    group_id: str
    file_name: str
    version: int = 1
    status: str = "SUBMITTED"
    milestone_title: Optional[str] = None
    file_path: Optional[str] = None
    notes: Optional[str] = None


class TaskDto(BaseModel):
    id: str
    title: str
    status: str = "PENDING"
    due_date: Optional[str] = None


class CoordinatorBatchDto(BaseModel):
    batch_id: str
    batch_name: str
    academic_year_name: str
    coordinator_name: Optional[str] = None


class ReviewDto(BaseModel):
    id: str
    title: str
    group_name: str
    panel: Optional[str] = None
    room: Optional[str] = None
    scheduled_at: Optional[str] = None
    approved_by_hod: bool = False


class RubricTemplateDto(BaseModel):
    id: str
    name: str
    department_id: Optional[str] = None


class ProjectMarksDto(BaseModel):
    project_id: str
    project_title: str
    group_name: str
    department_name: Optional[str] = None
    total_marks: Optional[int] = None
    grade: Optional[str] = None
    submitted_to_hod: bool = False
    locked_by_hod: bool = False
    published_at: Optional[str] = None


class FeedbackDto(BaseModel):
    id: str
    project_id: str
    group_id: str
    author_name: Optional[str] = None
    message: str = ""
    created_at: Optional[str] = None


class MeetingLogDto(BaseModel):
    id: str
    project_id: str
    group_id: str
    summary: str = ""
    created_at: Optional[str] = None


class AnnouncementDto(BaseModel):
    id: str
    title: str
    body: str = ""
    scope: str = "COLLEGE"
    created_at: Optional[str] = None


class NotificationDto(BaseModel):
    id: str
    title: str
    body: str = ""
    status: str = "UNREAD"
    created_at: Optional[str] = None


class AnalyticsDto(BaseModel):
    pass_rate: float = 0.0
    average_marks: float = 0.0
    published_count: int = 0
    rows: List[dict[str, Any]] = []


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@router.get("/overview", response_model=WorkspaceOverviewDto)
def overview() -> WorkspaceOverviewDto:
    return WorkspaceOverviewDto()


@router.get("/milestones", response_model=List[MilestoneDto])
def list_milestones(project_id: Optional[str] = Query(None)) -> List[MilestoneDto]:
    return []


@router.post("/milestones", response_model=MilestoneDto)
def create_milestone(payload: dict[str, Any] = Body(...)) -> MilestoneDto:
    return MilestoneDto(id=payload.get("id", "new"), title=payload.get("title", ""))


@router.patch("/milestones/{milestone_id}", response_model=MilestoneDto)
def patch_milestone(milestone_id: str, payload: dict[str, Any] = Body(...)) -> MilestoneDto:
    return MilestoneDto(id=milestone_id, title=payload.get("title", ""))


@router.post("/tasks", response_model=TaskDto)
def create_task(payload: dict[str, Any] = Body(...)) -> TaskDto:
    return TaskDto(id=payload.get("id", "new"), title=payload.get("title", ""))


@router.patch("/tasks/{task_id}", response_model=TaskDto)
def patch_task(task_id: str, payload: dict[str, Any] = Body(...)) -> TaskDto:
    return TaskDto(id=task_id, title=payload.get("title", ""))


@router.get("/submissions", response_model=List[SubmissionDto])
def list_submissions(project_id: Optional[str] = Query(None)) -> List[SubmissionDto]:
    return []


@router.post("/submissions", response_model=SubmissionDto)
def create_submission(payload: dict[str, Any] = Body(...)) -> SubmissionDto:
    return SubmissionDto(
        id=payload.get("id", "new"),
        file_name=payload.get("file_name", ""),
        group_id=payload.get("group_id", ""),
    )


@router.patch("/submissions/{submission_id}", response_model=SubmissionDto)
def patch_submission(submission_id: str, payload: dict[str, Any] = Body(...)) -> SubmissionDto:
    return SubmissionDto(id=submission_id, file_name=payload.get("file_name", ""), group_id="")


@router.get("/coordinators", response_model=List[CoordinatorBatchDto])
def list_coordinators() -> List[CoordinatorBatchDto]:
    return []


@router.post("/coordinators/assign", response_model=CoordinatorBatchDto)
def assign_coordinator(payload: dict[str, Any] = Body(...)) -> CoordinatorBatchDto:
    return CoordinatorBatchDto(
        batch_id=payload.get("batch_id", ""),
        batch_name=payload.get("batch_name", ""),
        academic_year_name=payload.get("academic_year_name", ""),
    )


@router.get("/reviews", response_model=List[ReviewDto])
def list_reviews() -> List[ReviewDto]:
    return []


@router.post("/reviews", response_model=ReviewDto)
def create_review(payload: dict[str, Any] = Body(...)) -> ReviewDto:
    return ReviewDto(
        id=payload.get("id", "new"),
        title=payload.get("title", ""),
        group_name=payload.get("group_name", ""),
    )


@router.patch("/reviews/{review_id}", response_model=ReviewDto)
def patch_review(review_id: str, payload: dict[str, Any] = Body(...)) -> ReviewDto:
    return ReviewDto(id=review_id, title=payload.get("title", ""), group_name="")


@router.post("/reviews/{review_id}/approve", response_model=ReviewDto)
def approve_review(review_id: str) -> ReviewDto:
    return ReviewDto(id=review_id, title="", group_name="", approved_by_hod=True)


@router.post("/reviews/{review_id}/notify", response_model=dict[str, int])
def notify_review(review_id: str) -> dict[str, int]:
    return {"notified": 0}


@router.get("/rubrics", response_model=List[RubricTemplateDto])
def list_rubrics() -> List[RubricTemplateDto]:
    return []


@router.post("/rubrics", response_model=RubricTemplateDto)
def create_rubric(payload: dict[str, Any] = Body(...)) -> RubricTemplateDto:
    return RubricTemplateDto(id=payload.get("id", "new"), name=payload.get("name", ""))


@router.patch("/rubrics/{rubric_id}", response_model=RubricTemplateDto)
def patch_rubric(rubric_id: str, payload: dict[str, Any] = Body(...)) -> RubricTemplateDto:
    return RubricTemplateDto(id=rubric_id, name=payload.get("name", ""))


@router.delete("/rubrics/{rubric_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rubric(rubric_id: str) -> None:
    return None


@router.get("/marks", response_model=List[ProjectMarksDto])
def list_marks() -> List[ProjectMarksDto]:
    return []


@router.post("/evaluations", response_model=ProjectMarksDto)
def create_evaluation(payload: dict[str, Any] = Body(...)) -> ProjectMarksDto:
    return ProjectMarksDto(
        project_id=payload.get("project_id", ""),
        project_title=payload.get("project_title", ""),
        group_name=payload.get("group_name", ""),
        total_marks=payload.get("total_marks"),
    )


@router.post("/marks/{project_id}/compile", response_model=ProjectMarksDto)
def compile_marks(project_id: str, remarks: Optional[str] = None) -> ProjectMarksDto:
    return ProjectMarksDto(project_id=project_id, project_title="", group_name="")


@router.post("/marks/{project_id}/lock", response_model=ProjectMarksDto)
def lock_marks(project_id: str, remarks: Optional[str] = None) -> ProjectMarksDto:
    return ProjectMarksDto(project_id=project_id, project_title="", group_name="")


@router.post("/marks/{project_id}/publish", response_model=ProjectMarksDto)
def publish_marks(project_id: str, remarks: Optional[str] = None) -> ProjectMarksDto:
    return ProjectMarksDto(project_id=project_id, project_title="", group_name="")


@router.get("/feedback", response_model=List[FeedbackDto])
def list_feedback() -> List[FeedbackDto]:
    return []


@router.post("/feedback", response_model=FeedbackDto)
def create_feedback(payload: dict[str, Any] = Body(...)) -> FeedbackDto:
    return FeedbackDto(
        id=payload.get("id", "new"),
        project_id=payload.get("project_id", ""),
        message=payload.get("message", ""),
    )


@router.get("/meetings", response_model=List[MeetingLogDto])
def list_meetings() -> List[MeetingLogDto]:
    return []


@router.post("/meetings", response_model=MeetingLogDto)
def create_meeting(payload: dict[str, Any] = Body(...)) -> MeetingLogDto:
    return MeetingLogDto(
        id=payload.get("id", "new"),
        project_id=payload.get("project_id", ""),
        summary=payload.get("summary", ""),
    )


@router.get("/announcements", response_model=List[AnnouncementDto])
def list_announcements() -> List[AnnouncementDto]:
    return []


@router.post("/announcements", response_model=AnnouncementDto)
def create_announcement(payload: dict[str, Any] = Body(...)) -> AnnouncementDto:
    return AnnouncementDto(
        id=payload.get("id", "new"),
        title=payload.get("title", ""),
        body=payload.get("body", ""),
    )


@router.get("/notifications", response_model=List[NotificationDto])
def list_notifications() -> List[NotificationDto]:
    return []


@router.patch("/notifications/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_notification_read(notification_id: str) -> None:
    return None


@router.post("/notifications/read-all", response_model=dict[str, int])
def mark_all_notifications_read() -> dict[str, int]:
    return {"marked_read": 0}


@router.get("/analytics", response_model=AnalyticsDto)
def analytics() -> AnalyticsDto:
    return AnalyticsDto()
