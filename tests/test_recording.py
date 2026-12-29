"""Tests for recording interval availability without importing Home Assistant."""

import importlib.util
from pathlib import Path

import pytest


# Load the pure helper directly: importing the integration package would execute
# its Home Assistant-dependent __init__.py, which these unit tests do not need.
MODULE_PATH = (
    Path(__file__).parents[1]
    / "custom_components"
    / "frigate_recording_downloader"
    / "recording.py"
)
SPEC = importlib.util.spec_from_file_location("recording_helpers", MODULE_PATH)
recording_helpers = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(recording_helpers)
available_recording_seconds = recording_helpers.available_recording_seconds
export_download_url = recording_helpers.export_download_url
export_job_state = recording_helpers.export_job_state
download_bytes_match = recording_helpers.download_bytes_match
export_creation_url = recording_helpers.export_creation_url
export_job_url = recording_helpers.export_job_url
export_record_url = recording_helpers.export_record_url
export_cleanup_ready = recording_helpers.export_cleanup_ready
stale_downloader_export_id = recording_helpers.stale_downloader_export_id
export_cleanup_url = recording_helpers.export_cleanup_url
legacy_export_cleanup_url = recording_helpers.legacy_export_cleanup_url


@pytest.mark.parametrize(
    ("recordings", "expected"),
    [
        ([], (0, 0)),
        ([{"start_time": 10, "end_time": 20}], (10, 1)),
        (
            [
                {"start_time": 10, "end_time": 25},
                {"start_time": 20, "end_time": 30},
            ],
            (20, 1),
        ),
        (
            [
                {"start_time": 10, "end_time": 20},
                {"start_time": 20, "end_time": 30},
            ],
            (20, 1),
        ),
        (
            [
                {"start_time": 10, "end_time": 20},
                {"start_time": 30, "end_time": 40},
            ],
            (20, 2),
        ),
    ],
)
def test_available_recording_seconds_merges_intervals(recordings, expected):
    assert available_recording_seconds(recordings, 0, 100) == expected


def test_clips_intervals_to_requested_window():
    recordings = [{"start_time": 5, "end_time": 25}]
    assert available_recording_seconds(recordings, 10, 20) == (10, 1)


def test_ignores_intervals_outside_requested_window():
    recordings = [
        {"start_time": 0, "end_time": 9},
        {"start_time": 21, "end_time": 30},
    ]
    assert available_recording_seconds(recordings, 10, 20) == (0, 0)


def test_prefers_main_stream_over_sub_and_other_streams():
    recordings = [
        {"start_time": 10, "end_time": 20, "stream_type": "main"},
        {"start_time": 30, "end_time": 50, "stream_type": "sub"},
        {"start_time": 60, "end_time": 90, "stream_type": "audio"},
    ]
    assert available_recording_seconds(recordings, 0, 100) == (10, 1)


def test_falls_back_to_sub_stream_when_main_is_missing():
    recordings = [
        {"start_time": 10, "end_time": 20, "stream_type": "sub"},
        {"start_time": 30, "end_time": 50, "stream_type": "audio"},
    ]
    assert available_recording_seconds(recordings, 0, 100) == (10, 1)


def test_falls_back_to_other_stream_types():
    recordings = [{"start_time": 10, "end_time": 20, "stream_type": "audio"}]
    assert available_recording_seconds(recordings, 0, 100) == (10, 1)


@pytest.mark.parametrize(
    "recordings",
    [
        None,
        {},
        ["not-a-recording"],
        [{}],
        [{"start_time": "bad", "end_time": 20}],
        [{"start_time": 10}],
        [{"start_time": float("nan"), "end_time": 20}],
        [{"start_time": 10, "end_time": float("inf")}],
    ],
)
def test_rejects_invalid_recording_data(recordings):
    with pytest.raises(ValueError):
        available_recording_seconds(recordings, 0, 100)


@pytest.mark.parametrize(
    ("auth_url", "video_path", "expected"),
    [
        ("https://frigate.example", "/media/frigate/exports/front_door_abc123.mp4", "https://frigate.example/exports/front_door_abc123.mp4"),
        ("https://frigate.example/", "/media/frigate/exports/front_door_abc123.mp4", "https://frigate.example/exports/front_door_abc123.mp4"),
        ("https://frigate.example", "/media/frigate/exports/front door_abc123.mp4", "https://frigate.example/exports/front%20door_abc123.mp4"),
    ],
)
def test_export_download_url(auth_url, video_path, expected):
    assert export_download_url(auth_url, video_path) == expected


@pytest.mark.parametrize(
    "video_path",
    [
        None,
        "/media/frigate/recordings/front_door/00.00.mp4",
        "/media/frigate/exports/../../config/secrets.yaml",
        "/media/frigate/exports/front_door_abc123.mkv",
        "relative/path.mp4",
    ],
)
def test_export_download_url_rejects_unsafe_paths(video_path):
    with pytest.raises(ValueError):
        export_download_url("https://frigate.example", video_path)


@pytest.mark.parametrize(
    ("job_status", "expected"),
    [
        ("queued", "running"),
        ("running", "running"),
        ("processing", "running"),
        ("success", "ready"),
        ("completed", "ready"),
        ("failed", "failed"),
        ("cancelled", "failed"),
        ("canceled", "failed"),
        (None, "running"),
        ("", "running"),
    ],
)
def test_export_job_state(job_status, expected):
    assert export_job_state(job_status) == expected


@pytest.mark.parametrize(
    ("bytes_sent", "expected_bytes", "expected"),
    [
        (2_100_000_000, 2_100_000_000, True),
        (2_099_999_999, 2_100_000_000, False),
        (0, 1, False),
        (1024, None, True),
    ],
)
def test_download_bytes_match(bytes_sent, expected_bytes, expected):
    assert download_bytes_match(bytes_sent, expected_bytes) is expected


def test_three_hour_request_reports_discontinuous_recording_coverage():
    # Simulate the user's real-world case: three hours requested, with
    # 1h32m of retained footage split across two separate recording intervals.
    recordings = [
        {"start_time": 0, "end_time": 3600, "stream_type": "main"},
        {"start_time": 5400, "end_time": 7320, "stream_type": "main"},
    ]

    available_seconds, interval_count = available_recording_seconds(
        recordings, 0, 3 * 60 * 60
    )

    assert available_seconds == 5520
    assert interval_count == 2


def test_long_recording_uses_frigate_export_api_endpoints():
    # Keep the background export workflow distinct from the old direct clip URL.
    assert export_creation_url(
        "https://frigate.example/", "front door", 1000, 11800
    ) == "https://frigate.example/api/export/front%20door/start/1000/end/11800"
    assert export_job_url(
        "https://frigate.example/", "export-123"
    ) == "https://frigate.example/api/jobs/export/export-123"
    assert export_record_url(
        "https://frigate.example/", "export-123"
    ) == "https://frigate.example/api/exports/export-123"


def test_export_cleanup_supports_current_and_legacy_endpoints():
    assert export_cleanup_url(
        "https://frigate.example/"
    ) == "https://frigate.example/api/exports/delete"
    assert legacy_export_cleanup_url(
        "https://frigate.example/", "export-123"
    ) == "https://frigate.example/api/export/export-123"


@pytest.mark.parametrize(
    ("export_data", "expected"),
    [
        ({"in_progress": True}, False),
        ({"in_progress": False}, True),
        ({"in_progress": None}, False),
        ({}, False),
        (None, False),
        ([], False),
        ({"status": "completed"}, False),
        ({"in_progress": "false"}, False),
        ({"in_progress": 0}, False),
    ],
)
def test_export_cleanup_requires_explicit_finished_state(export_data, expected):
    """Never authorize deletion without an explicit boolean false from Frigate."""
    assert export_cleanup_ready(export_data) is expected



@pytest.mark.parametrize(
    ("export_data", "now", "expected"),
    [
        (
            {
                "id": "backyard_wfcmvc",
                "camera": "backyard",
                "date": 1000,
                "video_path": "/media/frigate/exports/backyard_20261229_110000-20261229_120000_wfcmvc.mp4",
                "in_progress": False,
            },
            1000 + 24 * 60 * 60,
            None,
        ),
        (
            {
                "id": "backyard_wfcmvc",
                "camera": "backyard",
                "date": 1000,
                "video_path": "/media/frigate/exports/backyard_20261229_110000-20261229_120000_wfcmvc.mp4",
                "in_progress": False,
            },
            1000 + 24 * 60 * 60 + 1,
            "backyard_wfcmvc",
        ),
        (
            {
                "id": "backyard_wfcmvc",
                "camera": "backyard",
                "date": 1000,
                "video_path": "/media/frigate/exports/backyard_20261229_110000-20261229_120000_wfcmvc.mp4",
                "in_progress": True,
            },
            1000 + 48 * 60 * 60,
            None,
        ),
        (
            {
                "id": "user_export",
                "camera": "backyard",
                "date": 1000,
                "video_path": "/media/frigate/exports/backyard_20261229_110000-20261229_120000_wfcmvc.mp4",
                "in_progress": False,
            },
            1000 + 48 * 60 * 60,
            None,
        ),
        (
            {
                "id": "backyard_wfcmvc",
                "camera": "backyard",
                "date": 1000,
                "video_path": "/media/frigate/exports/../important.mp4",
                "in_progress": False,
            },
            1000 + 48 * 60 * 60,
            None,
        ),
        (
            {
                "id": "backyard_wfcmvc",
                "camera": "backyard",
                "date": 1000,
                "video_path": "/media/frigate/exports/backyard_20261229_110000-20261229_120000_wfcmvc.mp4",
                "in_progress": False,
            },
            999,
            None,
        ),
    ],
)
def test_stale_downloader_export_id_only_matches_old_completed_own_exports(
    export_data, now, expected
):
    assert stale_downloader_export_id(export_data, now) == expected
