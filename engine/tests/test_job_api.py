import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

import app as engine_app


class JobApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.temp.name) / "jobs.sqlite3"
        self.output_dir = Path(self.temp.name) / "outputs"
        self.patches = [
            patch.object(engine_app, "DB_PATH", self.db_path),
            patch.object(engine_app, "OUTPUT_DIR", self.output_dir),
            patch.object(engine_app, "ACTIVE", set()),
        ]
        for p in self.patches:
            p.start()
        self.client = TestClient(engine_app.app)

    def tearDown(self):
        for p in reversed(self.patches):
            p.stop()
        self.temp.cleanup()

    def test_health_reports_cpu_and_capacity(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["gpu_required"])
        self.assertIn("max_concurrent_jobs", response.json())

    def test_invalid_duration_rejected(self):
        response = self.client.post("/jobs", data={
            "prompt": "test", "duration_seconds": "9", "aspect_ratio": "3:2", "style": "Cinematic"
        })
        self.assertEqual(response.status_code, 400)

    def test_empty_prompt_rejected(self):
        response = self.client.post("/jobs", data={
            "prompt": "   ", "duration_seconds": "6", "aspect_ratio": "3:2", "style": "Cinematic"
        })
        self.assertEqual(response.status_code, 400)

    def test_job_status_and_video_url_shape(self):
        with engine_app.connect() as db:
            db.execute("INSERT INTO jobs (id,prompt,duration_seconds,aspect_ratio,style,status,created_at,progress,updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
                       ("jobtest", "hello", 6, "3:2", "Cinematic", "queued", "2026-01-01T00:00:00+00:00", 0.0, ""))
        response = self.client.get("/jobs/jobtest")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "queued")
        self.assertEqual(response.json()["progress"], 0.0)
        self.assertIsNone(response.json()["video_url"])
        self.assertNotIn("output_file", response.json())

    def test_unknown_job_returns_404(self):
        self.assertEqual(self.client.get("/jobs/not-found").status_code, 404)


if __name__ == "__main__":
    unittest.main()
