# VisualTalk-Bench

Academic project page for **VisualTalk-Bench: Evaluating Question-Driven Avatar-Led Video Explanations**.

- Paper: https://arxiv.org/abs/2611.25444
- Project page: https://leaddeopenlab.github.io/VisualTalk-Bench/

Xin Zhang, Tujie Xu, Zhiyi Chen, Xiaodong Zhang, Sicheng Yang, and Minglei Li. University of Science and Technology of China, Leadde AI, and Tsinghua University.

This repository contains the **project website**. The evaluation code is available in [VisualTalk-Bench-Evaluation](https://github.com/LeaddeOpenLab/VisualTalk-Bench-Evaluation). The full dataset is planned for release; this repository contains the website source and selected demos.

## Local preview

Requires Node.js 20 or newer. The website has no runtime package dependencies.

```sh
npm run dev
```

Open http://127.0.0.1:8030/. The loopback server supports byte-range video seeking.

## Verify and build

```sh
npm run check
npm run build
```

Checks verify the 12 original reference-video hashes, asset paths, six-agent result values, internal anchors, and JavaScript syntax. The build copies only static website files and assets into `dist/`.

Browser verification uses Playwright with Chromium:

```sh
npm run test:browser
```

## GitHub Pages

The Pages workflow is manually triggered. Select GitHub Actions in repository Settings → Pages, then run **Deploy project page (manual)** from the Actions tab. Only `dist/` is deployed.

## Content

The page includes task illustrations, the evaluation protocol, the Avatar-O Agent pipeline, quantitative results, and 12 selected reference scenes across finance and Chinese/English education. Finance video examples show a single scene, not a complete three-scene answer.

Paper assets and media are research materials supplied by the authors. No blanket redistribution license is granted by this website repository.
