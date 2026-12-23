---
name: time-skill
description: Display the current time in the United Kingdom (Europe/London). Use when the user asks for the current time, UK time, GMT or BST.
user-invocable: true
---

# Time Skill

This skill displays the current date and time in the United Kingdom.

## Instructions

1. **Get Current Time**: Run the following bash command:
   ```
   TZ='Europe/London' date '+%Y-%m-%d %H:%M:%S %Z'
   ```

2. **Display Result**: Show the time in this format:
   ```
   Current Time in the UK: YYYY-MM-DD HH:MM:SS GMT|BST
   ```

## Requirements

- Always use the `Europe/London` timezone (DST-aware)
- Use 24-hour format
- Include the date alongside the time
- Keep the output concise — no extra commentary
