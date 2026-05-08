# ExecPlan

1. Extend the data model to support shared, versioned asset projects.
   - Add a first-class asset project model that covers both `character` and `setting`.
   - Keep the current book/version flow intact, but reuse the same versioning pattern for asset projects.
   - Store the minimum editable inputs for now:
     - `description` as the only required user text input
     - `styleGuide` as the editable illustration style injection block
     - `layoutSpec` as the structured reference-sheet layout definition
     - `prompt` as the composed prompt used for generation
     - `generatedOutput` as the structured sheet result
   - Make each version snapshot self-contained so restore can recover the exact prompt, style guide, layout, and output context.

2. Define the prompt schema and composition pipeline.
   - Build a deterministic prompt composer that merges the user description, the style guide, the layout spec, and any canonical continuity constraints.
   - Treat the composed prompt as editable in the UI.
   - Let structured inputs remain the source of truth, while prompt edits update the actual generation text.
   - Add a reusable style-guide library so the user can inject a detailed illustration style without rewriting it manually each time.
   - Keep the prompt format explicit enough that future renderers or downstream generators can reuse it without guessing.

3. Define a reference-sheet layout format for generated assets.
   - Character sheets should support multiple poses/views on one canvas, such as:
     - full-body front view
     - side view
     - action pose
     - expression strip or facial closeups
   - Setting sheets should support multiple views/details on one canvas, such as:
     - wide establishing view
     - interior or exterior detail crop
     - material or texture closeup
     - annotated spatial notes
   - Serialize the layout format into the prompt so the model gets clear instructions on canvas composition, pose count, framing, and labels.
   - Keep the layout model structured so it can later drive real compositing or validation logic.

4. Build a shared creation and editing flow for characters and settings.
   - Use the same editor structure for both asset kinds.
   - Start from a single text input for the asset description.
   - Add editable panels for the style guide, layout spec, and composed prompt.
   - Make prompt changes propagate from the structured fields, and structured field changes propagate back into the prompt.
   - Keep the interaction model simple and closer to a natural-language version of building a character or house in The Sims.

5. Wire generation through the shared asset pipeline.
   - Replace the current flat asset generation with a structured reference-sheet generation step.
   - Send the composed prompt to the model as the generation input.
   - Have the model return structured sheet metadata instead of only prose.
   - Persist both the generation prompt and the structured result.
   - Reuse one code path for characters and settings, with kind-specific layout templates and style injection.

6. Reuse the existing versioning system for asset projects.
   - Add create, lock, and restore behaviors for asset project versions.
   - Version the working asset project, not just the generated image result.
   - Include the prompt schema and layout schema in each version snapshot so the generation context remains recoverable.
   - Keep the same mental model as the existing book draft/version flow so the UI stays consistent.

7. Update the UI to expose the new workflow cleanly.
   - Add entry points for character creation and setting creation.
   - Show the version history and current working draft for each asset.
   - Surface the style guide as a reusable editable block.
   - Surface the reference-sheet layout as a structured editable block.
   - Keep the existing book editor and the new asset editors aligned so the workspace feels like one system instead of two separate tools.

8. Verify the critical paths.
   - Add tests for prompt composition, layout serialization, and asset version restore behavior.
   - Add tests that prove character and setting flows share the same implementation path where intended.
   - Add coverage for generation job persistence so prompt, model, parameters, and output remain inspectable.
   - Smoke test the app after the changes so the shared workflow still loads and edits correctly.
