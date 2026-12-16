# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Language

Write all code identifiers in English, never Swedish. This includes function names, variable names, type names, component names, file names, and folder names.

User-facing copy, voice prompts, and spoken keyword lists may stay in Swedish, because workshop staff use the app in Swedish.

# Environment

BikeOffice Service (formerly Snapbike) is under development and runs against the BikeOffice **staging** environment: Supabase project `cykelnatur-staging` and the backend at https://staging.api.bikeoffice.se (repo `../bikeoffice-sf-be`). It shares login and accounts with BikeOffice. Larger migrations and backend changes are fine here; there is no production data to protect.

## code structure.
All code, function names and variables should always be in english.

Reuse code if possible, if an element contains roughly the same thing. Then consider creating a const of it and call in a loop or use the const as a param. If a view structure is reused in multiple views, create a component.

One component per purpose: there is no reason to have several components that do the same thing. Before creating one, look for an existing one and extend it (e.g. with a prop or mode); when two overlap, merge them and delete the extra.

## 1. Think Before Coding
Don't assume. Don't hide confusion. Surface tradeoffs.

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them.
- If a simpler approach exists, say so.
- If something is unclear, stop. Name what's confusing.

## 2. Simplicity First
Minimum code that solves the problem. Nothing speculative.

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" that wasn't requested.
- No error handling for impossible scenarios.
- No support for legacy. If 100% needed -> ask
- If 200 lines could be 50, rewrite it.

## 3. Surgical Changes
Touch only what you must. Clean up only your own mess.

- Don't "improve" adjacent code or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice dead code, mention it — don't delete it.

## 4. Goal-Driven Execution
Define success criteria. Loop until verified.

Transform tasks into verifiable goals:
- "Add validation" → "Write tests, then make them pass"
- "Fix the bug" → "Reproduce it in a test, then fix"
- "Refactor X" → "Ensure tests pass before and after"
