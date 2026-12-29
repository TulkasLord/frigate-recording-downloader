"""Pure recording interval calculations shared by the API and tests."""

from __future__ import annotations

import math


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
