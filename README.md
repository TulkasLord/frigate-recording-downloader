# Frigate Recording Downloader

A Home Assistant custom integration that adds a sidebar panel for downloading a one-hour MP4 clip directly from Frigate.

## Project status

Development is in progress. The direct Frigate MP4 endpoint and login flow have been verified against Frigate 0.17.1. The Home Assistant integration still requires end-to-end validation before a public release.

## Design goals

- Discover Frigate cameras dynamically.
- Download one continuous hour as an MP4, preserving the source recording's speed and audio.
- Prompt for Frigate credentials for every download.
- Keep Frigate passwords and authentication tokens on the Home Assistant backend.
- Use Frigate's direct MP4 endpoint rather than creating permanent exports.
- Do not modify Home Assistant's built-in Frigate integration or expose additional network ports.

## Installation

This repository is not yet ready for installation. HACS/Marketplace metadata, automated validation, and a tested release will be added before publication.

## Network requirements

The initial implementation targets a Frigate instance reachable from the Home Assistant backend. Camera discovery uses Frigate's internal API; authenticated login and MP4 retrieval use Frigate's authenticated API. Keep Frigate's unauthenticated internal API restricted to trusted local access.

## Privacy

Do not include private addresses, credentials, authentication tokens, camera snapshots, or environment-specific configuration in issues, documentation, or commits.