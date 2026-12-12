"""Punct de intrare: `uvicorn main:app`. Toată logica e în pachetele app/, routers/, services/, schemas/."""
from app.factory import create_app

app = create_app()
