# Agent Architecture

This repository powers Aiko-Control-Centre.

Agents:

Aiko
Assistant and orchestrator.

Analyst
Analytics and data intelligence.

Builder
Code implementation using Claude Code.

Researcher
Information gathering.

Ops
Automation and infrastructure.

Task Lifecycle:

Inbox
Ready
Running
Blocked
Review
Done

Execution rule:

Tasks moved to Ready with auto_run=true trigger agent execution.