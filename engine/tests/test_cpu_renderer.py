import unittest

from core.cpu_renderer import _frame, render_cpu


class CpuRendererAspectRatioTests(unittest.TestCase):
    def test_frame_dimensions_follow_requested_ratio(self):
        self.assertEqual(_frame("test scene", 0, 1, 0.0, "Cinematic", 640, 426).size, (640, 426))
        self.assertEqual(_frame("test scene", 0, 1, 0.0, "Cinematic", 640, 360).size, (640, 360))

    def test_invalid_aspect_ratio_is_rejected_before_render(self):
        with self.assertRaisesRegex(ValueError, "3:2 or 16:9"):
            render_cpu("test scene", 6, "1:1", "Cinematic", None)


if __name__ == "__main__":
    unittest.main()
