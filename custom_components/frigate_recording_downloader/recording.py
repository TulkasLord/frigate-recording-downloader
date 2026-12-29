"""Pure recording interval calculations shared by the API and tests."""

from __future__ import annotations

import math
import re
from pathlib import PurePosixPath
from urllib.parse import quote


def available_recording_seconds(recordings, start_ts, end_ts):
    """Return the union duration and interval count within the requested window."""
    if not isinstance(recordings, list):
        raise ValueError("Frigate returned an unexpected recordings response.")

    intervals_by_stream = {"main": [], "sub": []}
    other_intervals = []
    for recording in recordings:
        if not isinstance(recording, dict):
            raise ValueError("Frigate returned an invalid recording entry.")
        try:
            segment_start = float(recording["start_time"])
            segment_end = float(recording["end_time"])
        except (KeyError, TypeError, ValueError):
            raise ValueError("Frigate returned a recording without valid time bounds.") from None
        if not math.isfinite(segment_start) or not math.isfinite(segment_end):
            raise ValueError("Frigate returned invalid recording time bounds.")
        clipped_start = max(float(start_ts), segment_start)
        clipped_end = min(float(end_ts), segment_end)
        if clipped_end > clipped_start:
            stream_type = recording.get("stream_type")
            interval = (clipped_start, clipped_end)
            if stream_type in intervals_by_stream:
                intervals_by_stream[stream_type].append(interval)
            else:
                other_intervals.append(interval)

    # Frigate's clip endpoint prefers main, then sub, then other streams.
    if intervals_by_stream["main"]:
        intervals = intervals_by_stream["main"]
    elif intervals_by_stream["sub"]:
        intervals = intervals_by_stream["sub"]
    else:
        intervals = other_intervals

    if not intervals:
        return 0, 0

    intervals.sort()
    merged = []
    for interval_start, interval_end in intervals:
        if merged and interval_start <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], interval_end))
        else:
            merged.append((interval_start, interval_end))

    available_seconds = sum(end - start for start, end in merged)
    return min(end_ts - start_ts, int(round(available_seconds))), len(merged)


def export_download_url(auth_url, video_path):
    """Build a safe Frigate static URL for an exported MP4 file."""
    if not isinstance(video_path, str):
        raise ValueError("Frigate did not return an export video path.")

    path = PurePosixPath(video_path)
    if path.parent != PurePosixPath("/media/frigate/exports"):
        raise ValueError("Frigate returned an export path outside its exports directory.")

    filename = path.name
    if not filename.endswith(".mp4") or filename in {"", ".", ".."}:
        raise ValueError("Frigate returned an invalid MP4 filename.")

    return f"{auth_url.rstrip('/')}/exports/{quote(filename, safe='')}"


def export_cleanup_ready(export_data):
    """Return true only when Frigate explicitly confirms the export is finished.

    Missing or malformed progress metadata must never authorize deletion: doing
    so could remove an export while Frigate is still writing the MP4.
    """
    return (
        isinstance(export_data, dict)
        and export_data.get("in_progress") is False
    )


def export_job_state(status):
    """Normalize Frigate export job states into the downloader's UI states."""
    normalized = str(status or "").lower()
    if normalized in {"failed", "cancelled", "canceled"}:
        return "failed"
    if normalized in {"success", "completed"}:
        return "ready"
    return "running"


def download_bytes_match(bytes_sent, expected_bytes):
    """Return whether a streamed response matches its declared content length."""
    return expected_bytes is None or bytes_sent == expected_bytes


def export_creation_url(auth_url, camera, start_ts, end_ts):
    """Build Frigate's background export creation endpoint."""
    return (
        f"{auth_url.rstrip('/')}/api/export/{quote(camera, safe='')}"
        f"/start/{int(start_ts)}/end/{int(end_ts)}"
    )


def export_job_url(auth_url, export_id):
    """Build the Frigate export-job status endpoint."""
    return f"{auth_url.rstrip('/')}/api/jobs/export/{quote(export_id, safe='')}"


def export_record_url(auth_url, export_id):
    """Build the persistent Frigate export-record endpoint."""
    return f"{auth_url.rstrip('/')}/api/exports/{quote(export_id, safe='')}"


def export_cleanup_url(auth_url):
    """Build Frigate's bulk export-cleanup endpoint."""
    return f"{auth_url.rstrip('/')}/api/exports/delete"


def legacy_export_cleanup_url(auth_url, export_id):
    """Build the legacy single-export cleanup endpoint."""
    return f"{auth_url.rstrip('/')}/api/export/{quote(export_id, safe='')}"



def stale_downloader_export_id(export_data, now, max_age_seconds=24 * 60 * 60):
    """Return the ID of an old, completed export created by this integration."""
    if not isinstance(export_data, dict) or export_data.get("in_progress") is not False:
        return None

    camera = export_data.get("camera")
    export_id = export_data.get("id")
    video_path = export_data.get("video_path")
    try:
        created_at = float(export_data.get("date"))
    except (TypeError, ValueError):
        return None

    if (
        not isinstance(camera, str)
        or not re.fullmatch(r"[A-Za-z0-9_.-]{1,128}", camera)
        or not isinstance(export_id, str)
        or not isinstance(video_path, str)
        or not math.isfinite(created_at)
        or created_at > now
        or now - created_at <= max_age_seconds
    ):
        return None

    prefix, separator, suffix = export_id.rpartition("_")
    if prefix != camera or not separator or not re.fullmatch(r"[a-z0-9]{6}", suffix):
        return None

    filename = PurePosixPath(video_path).name
    expected = (
        rf"{re.escape(camera)}_\d{{8}}_\d{{6}}-"
        rf"\d{{8}}_\d{{6}}_{re.escape(suffix)}\.mp4"
    )
    if (
        PurePosixPath(video_path).parent != PurePosixPath("/media/frigate/exports")
        or not re.fullmatch(expected, filename)
    ):
        return None

    return export_id
