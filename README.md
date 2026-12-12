# jupyterlab_macaulay2

[![PyPI version](https://badge.fury.io/py/jupyterlab-macaulay2.svg)](https://pypi.org/project/jupyterlab-macaulay2/)
[![npm version](https://badge.fury.io/js/jupyterlab-macaulay2.svg)](https://www.npmjs.com/package/jupyterlab-macaulay2)
[![Github Actions Status](https://github.com/d-torrance/jupyterlab-macaulay2/workflows/build/badge.svg)](https://github.com/d-torrance/jupyterlab-macaulay2/actions/workflows/build.yml)

Syntax highlighting, documentation formatting, and interactive VectorGraphics for Macaulay2 in JupyterLab

The extension registers Macaulay2 with JupyterLab's CodeMirror language
registry, so code cells running the
[Macaulay2 kernel](https://github.com/Macaulay2/Macaulay2-Jupyter-Kernel/) and
files ending in `.m2` are highlighted as you type. Lines are indented
automatically inside unclosed brackets, and, with JupyterLab's code folding
turned on, brackets, block comments, and `///` strings can be folded.

It also highlights Macaulay2 that JupyterLab itself renders plain: `macaulay2`
and `m2` code fences in markdown cells, whatever their case, and the
documentation the kernel emits as raw HTML, which rendermime's markdown
highlighter never sees. Both use the same language and the same theme-aware
colors as the editor.

Alongside that, it fixes a few things about how the kernel's output is laid
out: examples and nets are left-aligned, and documentation `Usage:` lines keep
the label and the code on one line.

It also defines the TeX macros that Macaulay2 hardcodes for its HTML
documentation, such as `\PP` for $\mathbb{P}$, `\OO` for $\mathcal{O}$, and
`\Hom` for $\operatorname{Hom}$, so math in the documentation the kernel shows
renders as it does on the web. They are defined for markdown cells too.

It also makes pictures from Macaulay2's `VectorGraphics` package interactive:
3D pictures can be rotated, `Draggable` nodes dragged, and animations play.
This needs a trusted notebook: JupyterLab strips the SVG out of untrusted
outputs, so they show nothing until the notebook is trusted.

`vendor/VectorGraphics.js` is an unmodified copy of
`M2/Macaulay2/packages/VectorGraphics/VectorGraphics.js` on the `stable`
branch of [Macaulay2](https://github.com/Macaulay2/M2), by Paul Zinn-Justin.
To refresh it, run `jlpm vendor:update`.

## Requirements

- JupyterLab >= 4.3.5

## Install

To install the extension, execute:

```bash
pip install jupyterlab_macaulay2
```

## Uninstall

To remove the extension, execute:

```bash
pip uninstall jupyterlab_macaulay2
```

## Contributing

If you would like to contribute to this extension, please refer to the [Contributing Guide](CONTRIBUTING.md).
