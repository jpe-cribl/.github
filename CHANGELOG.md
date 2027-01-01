# Changelog

## [0.9.4](https://github.com/jpe-cribl/.github/compare/v0.9.3...v0.9.4) (2027-01-01)


### Bug Fixes

* **harness:** install the pack test harness with its lock file ([#114](https://github.com/jpe-cribl/.github/issues/114)) ([74aebb8](https://github.com/jpe-cribl/.github/commit/74aebb89f668fe01afd2f35fd23305704ec8cb09))

## [0.9.3](https://github.com/jpe-cribl/.github/compare/v0.9.2...v0.9.3) (2026-12-26)


### Bug Fixes

* **deps:** update all non-major dependencies ([#107](https://github.com/jpe-cribl/.github/issues/107)) ([6b98ee8](https://github.com/jpe-cribl/.github/commit/6b98ee8aa1224c8e59037232942990e01fdabeba))

## [0.9.2](https://github.com/jpe-cribl/.github/compare/v0.9.1...v0.9.2) (2026-12-23)


### Bug Fixes

* **harness:** pack ADDITIONAL_FILES entries in the test build ([#100](https://github.com/jpe-cribl/.github/issues/100)) ([8562a00](https://github.com/jpe-cribl/.github/commit/8562a00c08477ae0fe5a430419238fe92ca1704f))

## [0.9.1](https://github.com/jpe-cribl/.github/compare/v0.9.0...v0.9.1) (2026-12-23)


### Bug Fixes

* **scripts:** accept a two-word org prefix in the pack name check ([#104](https://github.com/jpe-cribl/.github/issues/104)) ([41b3e66](https://github.com/jpe-cribl/.github/commit/41b3e66a030296afb3cff7554baf80383e6f7ea6))

## [0.9.0](https://github.com/jpe-cribl/.github/compare/v0.8.0...v0.9.0) (2026-12-23)


### Features

* resolve pack variables in route filters ([#101](https://github.com/jpe-cribl/.github/issues/101)) ([45033c3](https://github.com/jpe-cribl/.github/commit/45033c3c76cdb253c103eb5ba06364552e72e968))

## [0.8.0](https://github.com/jpe-cribl/.github/compare/v0.7.1...v0.8.0) (2026-12-23)


### Features

* **agent:** qwen-code-local run j-27385e2f9e039fce ([68bd1ff](https://github.com/jpe-cribl/.github/commit/68bd1ff01c16f13cdde9fe552beba1c8d1f32674))


### Bug Fixes

* **harness:** fall back to PACK_TYPE when the pack name carries no type token ([#98](https://github.com/jpe-cribl/.github/issues/98)) ([68bd1ff](https://github.com/jpe-cribl/.github/commit/68bd1ff01c16f13cdde9fe552beba1c8d1f32674))

## [0.7.1](https://github.com/jpe-cribl/.github/compare/v0.7.0...v0.7.1) (2026-12-22)


### Bug Fixes

* **harness:** accept pack IDs with a two-segment org prefix ([#96](https://github.com/jpe-cribl/.github/issues/96)) ([2208269](https://github.com/jpe-cribl/.github/commit/22082691d8817344f40a71d3460af02ca7eaa692))

## [0.7.0](https://github.com/jpe-cribl/.github/compare/v0.6.0...v0.7.0) (2026-12-22)


### Features

* share the Cribl version list and publish into locked releases ([#95](https://github.com/jpe-cribl/.github/issues/95)) ([15fce8e](https://github.com/jpe-cribl/.github/commit/15fce8e30e499d4c47ebc34d8398c27242d25de5))
* test every pack at its minimum Cribl version ([#93](https://github.com/jpe-cribl/.github/issues/93)) ([5e7fc3e](https://github.com/jpe-cribl/.github/commit/5e7fc3eb3e60b827cc8c05d5ee6179f257f9dd13))

## [0.6.0](https://github.com/jpe-cribl/.github/compare/v0.5.2...v0.6.0) (2026-12-21)


### Features

* add an opt-in workflow for release checksums and provenance ([#90](https://github.com/jpe-cribl/.github/issues/90)) ([04390c5](https://github.com/jpe-cribl/.github/commit/04390c5b2eb7f73a113c0e1d3d79599b77c9c761))

## [0.5.2](https://github.com/jpe-cribl/.github/compare/v0.5.1...v0.5.2) (2026-12-20)


### Bug Fixes

* **harness:** accept a drop_unmatched default route when the pipeline exists ([#88](https://github.com/jpe-cribl/.github/issues/88)) ([ad1e811](https://github.com/jpe-cribl/.github/commit/ad1e811fc05abb8e2bf356ed77bdc9e96465438b))

## [0.5.1](https://github.com/jpe-cribl/.github/compare/v0.5.0...v0.5.1) (2026-12-19)


### Bug Fixes

* **deps:** update all non-major dependencies ([#85](https://github.com/jpe-cribl/.github/issues/85)) ([17cdf2c](https://github.com/jpe-cribl/.github/commit/17cdf2cf31b539b7dda2f2335aa5911ec618d374))

## [0.5.0](https://github.com/jpe-cribl/.github/compare/v0.4.0...v0.5.0) (2026-12-19)


### Features

* move the floating major tag on pack release ([#83](https://github.com/jpe-cribl/.github/issues/83)) ([17fedb9](https://github.com/jpe-cribl/.github/commit/17fedb9d5f2cf12ab9cee68bcc8c025a27bfabed))

## [0.4.0](https://github.com/jpe-cribl/.github/compare/v0.3.4...v0.4.0) (2026-12-16)


### Features

* load the Cribl rules plugin for Claude Code ([2da5714](https://github.com/jpe-cribl/.github/commit/2da5714952cc3e7ed2e0a1eb842e729053a3f2ee))
* load the Cribl rules plugin for Claude Code ([#79](https://github.com/jpe-cribl/.github/issues/79)) ([c663e99](https://github.com/jpe-cribl/.github/commit/c663e99f34a5ab0ecc7a539b9895b2ce8aab8f50))
* test packs against latest and the previous four minors automatically ([#78](https://github.com/jpe-cribl/.github/issues/78)) ([f5c6aaf](https://github.com/jpe-cribl/.github/commit/f5c6aaf752c0a9bbec8b8978b5976c787a2cf798))


### Bug Fixes

* isolate Stream test authentication per service container ([#81](https://github.com/jpe-cribl/.github/issues/81)) ([df73dc5](https://github.com/jpe-cribl/.github/commit/df73dc5840caf6f417a5a1cc39419b645fcd7a02))

## [0.3.4](https://github.com/jpe-cribl/.github/compare/v0.3.3...v0.3.4) (2026-12-16)


### Bug Fixes

* leave Sources out of the pack installed for pipeline tests ([#76](https://github.com/jpe-cribl/.github/issues/76)) ([0bf829e](https://github.com/jpe-cribl/.github/commit/0bf829e14a737aea4dc228f3d7c031951713b801))

## [0.3.3](https://github.com/jpe-cribl/.github/compare/v0.3.2...v0.3.3) (2026-12-16)


### Bug Fixes

* pass the shared yamllint config through the action config input ([#74](https://github.com/jpe-cribl/.github/issues/74)) ([cbd138d](https://github.com/jpe-cribl/.github/commit/cbd138db7b5aef9da5a1e979ddebe8b9e9bb524a))
* pass the shared yamllint config through the action's config input ([cbd138d](https://github.com/jpe-cribl/.github/commit/cbd138db7b5aef9da5a1e979ddebe8b9e9bb524a))

## [0.3.2](https://github.com/jpe-cribl/.github/compare/v0.3.1...v0.3.2) (2026-12-16)


### Bug Fixes

* lint pack YAML with the shared yamllint config ([#72](https://github.com/jpe-cribl/.github/issues/72)) ([bab9c9c](https://github.com/jpe-cribl/.github/commit/bab9c9c50d68506c909c5a866c27e7f872b71abd))

## [0.3.1](https://github.com/jpe-cribl/.github/compare/v0.3.0...v0.3.1) (2026-12-16)


### Bug Fixes

* release only when a push raises the package version ([#70](https://github.com/jpe-cribl/.github/issues/70)) ([6fa2d72](https://github.com/jpe-cribl/.github/commit/6fa2d72313eb15f003e5c7b5094630c301e2734a))

## [0.3.0](https://github.com/jpe-cribl/.github/compare/v0.2.0...v0.3.0) (2026-12-16)


### Features

* centralize Cribl pack release workflows ([#66](https://github.com/jpe-cribl/.github/issues/66)) ([b3f6c4a](https://github.com/jpe-cribl/.github/commit/b3f6c4af8c991a5d1a2e831e2fa1c3d8b31a1c07))
* share Cribl pack test harness ([114cef1](https://github.com/jpe-cribl/.github/commit/114cef1cbebdcf6cf41955d54d0f65fd56ed8b0e))
* share the Cribl pack test harness ([#67](https://github.com/jpe-cribl/.github/issues/67)) ([114cef1](https://github.com/jpe-cribl/.github/commit/114cef1cbebdcf6cf41955d54d0f65fd56ed8b0e))

## [0.2.0](https://github.com/jpe-cribl/.github/compare/v0.1.1...v0.2.0) (2026-12-16)


### Features

* **cribl-pack:** accept datatype routes in the route cross-reference tests ([#62](https://github.com/jpe-cribl/.github/issues/62)) ([5c5890d](https://github.com/jpe-cribl/.github/commit/5c5890df53976f06b78cbffeaf03a437df11c0a2))
* **scripts:** accept built-in pipelines and org-prefixed pack IDs in the structure check ([#64](https://github.com/jpe-cribl/.github/issues/64)) ([1247f32](https://github.com/jpe-cribl/.github/commit/1247f323e0808236ad745540a2748eec0df6ea96))

## [0.1.1](https://github.com/jpe-cribl/.github/compare/v0.1.0...v0.1.1) (2026-12-12)


### Bug Fixes

* **deps:** update all non-major dependencies ([0001c87](https://github.com/jpe-cribl/.github/commit/0001c87e8f8bff5fc4be3493337db3c2a2ea40ce))
* **deps:** update all non-major dependencies ([#59](https://github.com/jpe-cribl/.github/issues/59)) ([4a35df0](https://github.com/jpe-cribl/.github/commit/4a35df0de8c407ceb083272a16ad585b7f3fa100))

## 0.1.0 (2026-12-06)


### Features

* **ci:** expose inherited shared CI for organization rulesets ([79c7ec2](https://github.com/jpe-cribl/.github/commit/79c7ec2ef1fc807409de30b9f8d0ed98351bdf54))
* **ci:** expose inherited shared CI for organization rulesets ([#33](https://github.com/jpe-cribl/.github/issues/33)) ([ae6e055](https://github.com/jpe-cribl/.github/commit/ae6e055aca36c3ac551cfdb4cbd1e8a55ee90656))
* **ci:** move the floating major tag to every green main commit ([e242b84](https://github.com/jpe-cribl/.github/commit/e242b846059bded66f807aaef520ecebfa94b826))
* **ci:** move the floating major tag to every green main commit ([#55](https://github.com/jpe-cribl/.github/issues/55)) ([9e31a27](https://github.com/jpe-cribl/.github/commit/9e31a278c76246d35672d3e5d446502c36c0819d))
* **workflows:** declare versioned shared workflow releases ([#31](https://github.com/jpe-cribl/.github/issues/31)) ([048f12a](https://github.com/jpe-cribl/.github/commit/048f12a36299e91102e08939c90e5c0b4f24b362))
* **workflows:** publish versioned shared workflow releases ([4577cef](https://github.com/jpe-cribl/.github/commit/4577cefa13b30bbd1268deabe5d4a03c789e9cd6))


### Bug Fixes

* **deps:** update dependency pnpm to v12.21.0 ([#36](https://github.com/jpe-cribl/.github/issues/36)) ([2914246](https://github.com/jpe-cribl/.github/commit/29142462395a2ccb22eee35f31ac827519718f98))
* **deps:** update dependency pnpm to v12.23.0 ([#43](https://github.com/jpe-cribl/.github/issues/43)) ([ff53e73](https://github.com/jpe-cribl/.github/commit/ff53e73a1510498ea866e11c125d3ddf035749b3))
* **deps:** update jacobpevans/.github action to v1.59.1 ([#34](https://github.com/jpe-cribl/.github/issues/34)) ([007f826](https://github.com/jpe-cribl/.github/commit/007f82652c112af649019a30387177971a069409))
* **deps:** update jacobpevans/.github action to v1.61.0 ([#35](https://github.com/jpe-cribl/.github/issues/35)) ([b39ca53](https://github.com/jpe-cribl/.github/commit/b39ca53bba74a3a5e936d99c653913de708991ce))
* **deps:** update jacobpevans/.github action to v1.61.3 ([#37](https://github.com/jpe-cribl/.github/issues/37)) ([703813c](https://github.com/jpe-cribl/.github/commit/703813c04bc0065721bc4251f7fed1b231a4da6d))
* **deps:** update jacobpevans/.github action to v1.62.0 ([#38](https://github.com/jpe-cribl/.github/issues/38)) ([b8deb41](https://github.com/jpe-cribl/.github/commit/b8deb4115f9ff187c6b1b881fcef167f686e9f84))
* **deps:** update jacobpevans/.github action to v1.63.0 ([#39](https://github.com/jpe-cribl/.github/issues/39)) ([e3b3fb1](https://github.com/jpe-cribl/.github/commit/e3b3fb1bb30fc814ed85e8ce66a47ef63c8b6c08))
* **deps:** update jacobpevans/.github action to v1.65.0 ([#40](https://github.com/jpe-cribl/.github/issues/40)) ([145f3d1](https://github.com/jpe-cribl/.github/commit/145f3d1eb3128097381108a0b572897f76d2c122))
* **deps:** update jacobpevans/.github action to v1.66.0 ([#41](https://github.com/jpe-cribl/.github/issues/41)) ([b3afc02](https://github.com/jpe-cribl/.github/commit/b3afc02c82fc45f249be08fd742fa87917674aed))
* **deps:** update jacobpevans/.github action to v1.68.0 ([#42](https://github.com/jpe-cribl/.github/issues/42)) ([ebcbdca](https://github.com/jpe-cribl/.github/commit/ebcbdca7d6783884d49f668efbd17e1b4c4938e7))
* **deps:** update jacobpevans/.github action to v1.70.0 ([#44](https://github.com/jpe-cribl/.github/issues/44)) ([d81df62](https://github.com/jpe-cribl/.github/commit/d81df623051af4c98f0fb8a606c71e5be67246b5))
* **deps:** update jacobpevans/.github action to v1.70.1 ([#45](https://github.com/jpe-cribl/.github/issues/45)) ([e7105cb](https://github.com/jpe-cribl/.github/commit/e7105cbb47d45329f1fd0288dd292b340d4a64b8))
* **deps:** update jacobpevans/.github action to v1.71.0 ([#46](https://github.com/jpe-cribl/.github/issues/46)) ([9f2ad67](https://github.com/jpe-cribl/.github/commit/9f2ad675e96f0ae3b3bd3757dd838d70085967aa))
* **deps:** update jacobpevans/.github action to v1.72.0 ([80291e5](https://github.com/jpe-cribl/.github/commit/80291e5bb0dd1d30a7a6b82357670639581128e3))
* **deps:** update jacobpevans/.github action to v1.72.0 ([#48](https://github.com/jpe-cribl/.github/issues/48)) ([beb8fc4](https://github.com/jpe-cribl/.github/commit/beb8fc4e7b112401daedace3963d675b2b9c755f))
* **deps:** update jacobpevans/.github action to v1.73.1 ([a25c258](https://github.com/jpe-cribl/.github/commit/a25c258fd24e15ab5a0e6d0819a3b834dd894092))
* **deps:** update jacobpevans/.github action to v1.73.1 ([#49](https://github.com/jpe-cribl/.github/issues/49)) ([ab07063](https://github.com/jpe-cribl/.github/commit/ab070637efc6ddf2a43295a7db965275c14eb738))
* **deps:** update jacobpevans/.github action to v1.73.2 ([ecf64d8](https://github.com/jpe-cribl/.github/commit/ecf64d8e9ee8fb83ae4ef9ff8503f7c4907bcad2))
* **deps:** update jacobpevans/.github action to v1.73.2 ([#50](https://github.com/jpe-cribl/.github/issues/50)) ([cd535d3](https://github.com/jpe-cribl/.github/commit/cd535d3de94b85680477986a7997ae777d3367e7))
* **docs:** give CLAUDE.md a top-level heading ([391cd17](https://github.com/jpe-cribl/.github/commit/391cd17c3b546d0b69e9bd16ce74729528a6de10))
* **docs:** give CLAUDE.md a top-level heading ([#56](https://github.com/jpe-cribl/.github/issues/56)) ([1a68f44](https://github.com/jpe-cribl/.github/commit/1a68f44be06c1549df01b7628819419abea83f54))
* **release:** inherit the shared release reconciler ([f8ec705](https://github.com/jpe-cribl/.github/commit/f8ec705735172dd725ea26bd84dfa518fea5921d))
