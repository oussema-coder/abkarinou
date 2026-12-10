from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_user_id
from app.core.config import settings
from app.database.db import get_db
from app.models.models import Project, TeacherSettings
from app.schemas.schemas import (
    ProjectCreate,
    ProjectOut,
    ProjectUpdate,
    TeacherSettingsOut,
    TeacherSettingsUpdate,
)

router = APIRouter(prefix="/api", tags=["projects-settings"])


@router.get("/projects", response_model=List[ProjectOut])
def list_projects(
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    return (
        db.query(Project)
        .filter(Project.user_id == user_id)
        .order_by(Project.created_at.desc())
        .all()
    )


@router.post("/projects", response_model=ProjectOut)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    proj = Project(
        user_id=user_id,
        name=payload.name.strip(),
        description=payload.description,
        subject=payload.subject,
        grade=payload.grade,
        color=payload.color,
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    return proj


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: str,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    proj = (
        db.query(Project)
        .filter(Project.id == project_id, Project.user_id == user_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    for field in ("name", "description", "subject", "grade", "color"):
        val = getattr(payload, field)
        if val is not None:
            setattr(proj, field, val.strip() if isinstance(val, str) else val)
    db.commit()
    db.refresh(proj)
    return proj


@router.delete("/projects/{project_id}")
def delete_project(
    project_id: str,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    proj = (
        db.query(Project)
        .filter(Project.id == project_id, Project.user_id == user_id)
        .first()
    )
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(proj)
    db.commit()
    return {"deleted": True, "id": project_id}


def _get_or_create_settings(db: Session, user_id: str) -> TeacherSettings:
    s = db.query(TeacherSettings).filter(TeacherSettings.user_id == user_id).first()
    if not s:
        s = TeacherSettings(
            user_id=user_id,
            preferred_model=settings.GEMINI_MODEL,
        )
        db.add(s)
        db.commit()
        db.refresh(s)
    return s


@router.get("/settings", response_model=TeacherSettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    return _get_or_create_settings(db, user_id)


@router.patch("/settings", response_model=TeacherSettingsOut)
def update_settings(
    payload: TeacherSettingsUpdate,
    db: Session = Depends(get_db),
    user_id: str = Depends(get_user_id),
):
    s = _get_or_create_settings(db, user_id)
    for field in (
        "interface_language",
        "dark_mode",
        "default_grade",
        "default_subject",
        "grade_system",
        "preferred_model",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(s, field, val)
    db.commit()
    db.refresh(s)
    return s
