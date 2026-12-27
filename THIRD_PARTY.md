# Attribution and source material

## Three.js

`vendor/three/` contains Three.js 0.180.0 and the OrbitControls module. These files retain the upstream [MIT license](vendor/three/LICENSE), including the copyright notice for the Three.js authors. The application loads this local distribution rather than a CDN. See `scripts/fetch_three.py` for the pinned download locations.

## Research inspiration

Michael T. Wong, Douglas E. Zongker and David H. Salesin, *Computer-Generated Floral Ornament*, SIGGRAPH 1998, pp. 423–434. [Publisher DOI](https://doi.org/10.1145/280814.280948).

The repository includes an independent exploration and procedural artwork, not the paper's original implementation. A locally stored copy of the paper is excluded from Git; use the publisher link to access the source.

## Photo references

The Hydrangea, Meadow and Flemish motifs were developed from three locally supplied reference images. Their authors and redistribution terms are not recorded in this project, so the original images are excluded from Git. Source filenames and sampled color data remain documented for provenance in the [photo study notes](photos/motif-study.md).

The app renders authored vector and mesh motifs; it does not load the source photographs as textures. The generated motif sheet, thumbnails and screenshots show those procedural interpretations. Running the app, generating the motif sheet and testing the recorded palette data do not require the original photographs. Resampling colors with `scripts/sample-photo-palettes.ps1` does require the local source files.

## Generated artwork

`assets/`, the wild motif cabinet, the photo motif sheet and `docs/screenshots/` contain generated artwork and application captures. They are retained for the working interface and project documentation. Large manuscript specimen exports, personal export collections and temporary capture/test files are reproducible local outputs and are excluded from Git.
