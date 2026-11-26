# Deployment

1. Run `npm run check` and `npm run build`.
2. Push source and assets to `LeaddeOpenLab/VisualTalk-Bench`.
3. Set Settings → Pages → Source to **GitHub Actions**.
4. Manually run **Deploy project page (manual)**.
5. Verify https://leaddeopenlab.github.io/VisualTalk-Bench/ and video playback.

The workflow publishes only `dist/`. Development artifacts, QA screenshots, logs, node_modules, and internal task notes are excluded. All asset URLs are relative to support a repository subpath.
