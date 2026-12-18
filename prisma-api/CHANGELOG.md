# Changelog

## [1.4.0](https://github.com/equinor/prisma-decision/compare/prisma-api-v1.3.3...prisma-api-v1.4.0) (2026-12-18)


### Features

* **api:** Persist objective hierarchy links ([c500dc0](https://github.com/equinor/prisma-decision/commit/c500dc08590a342eb3ec2f853af7781c5d176320))
* **api:** Persist objective hierarchy links ([bf8924b](https://github.com/equinor/prisma-decision/commit/bf8924bf8fa3d96d1a344ca90f526600066fd995))
* enhance get_policy_table method to handle decision parents and … ([5afa105](https://github.com/equinor/prisma-decision/commit/5afa105f2922f9a7bad98a69967bdd58d1197dbc))
* enhance get_policy_table method to handle decision parents and optimize policy row calculations ([5d1abcc](https://github.com/equinor/prisma-decision/commit/5d1abcc5645f250310284d3a24dd440cb1951c0e))
* implement Value of Perfect Information endpoint and related ser… ([198f2f4](https://github.com/equinor/prisma-decision/commit/198f2f4d88857fb069020d4e1ec6715c6208487a))


### Bug Fixes

* **api:** Match objective types case-sensitively during link validation ([710d0af](https://github.com/equinor/prisma-decision/commit/710d0afa0b164a8360213b7274ce384ddeb71a63))
* enhance delete logic in IssueRepository to ensure related entiti… ([1769f2e](https://github.com/equinor/prisma-decision/commit/1769f2eb0d3f11fe7095df01f16c1cbb16f2d2ff))
* enhance delete logic in IssueRepository to ensure related entities are marked as deleted ([dece65e](https://github.com/equinor/prisma-decision/commit/dece65ed2aba73a9ca586ec8bdb00cd2d536a581))
* replace HashSet with ConcurrentDictionary for thread-safe caching ([#252](https://github.com/equinor/prisma-decision/issues/252)) ([f27b39b](https://github.com/equinor/prisma-decision/commit/f27b39bd3f45db018b45b460499f7dbfc503a915))
* **setup:** only accept a validated PEM file for the GitHub App key ([88a65ee](https://github.com/equinor/prisma-decision/commit/88a65ee20d7c05e6c9003ea05177ed1e5453b9cd))
* **whiteboard:** migrate legacy freehand outlines once ([1e5dfb2](https://github.com/equinor/prisma-decision/commit/1e5dfb2d738ca1d2c734ba2bb6d941c7b765c534))
* **whiteboard:** render clean dashed and dotted freehand strokes ([ee91f74](https://github.com/equinor/prisma-decision/commit/ee91f7452a29339b6e5fbd487d025753587fbc21))


### Code Refactoring

* **api:** Look up objective levels by type ([75efdd3](https://github.com/equinor/prisma-decision/commit/75efdd39e54be4bee89e711b7f7301da81ce4460))


### Documentation

* **agents:** add UI agent guide and move API conventions ([edbc5e9](https://github.com/equinor/prisma-decision/commit/edbc5e946db6e8bcf3ea942fe07a2186911f20f8))


### Continuous Integration

* deploy test from a shared TEST tag like PUBLIC and DESIGN ([1b3b774](https://github.com/equinor/prisma-decision/commit/1b3b774c37ca4e3b74c7e15baf4f2f1251abc3d9))
* run UI tests on every PR and fix the broken ones ([632087b](https://github.com/equinor/prisma-decision/commit/632087bbc39703349b0bc7542e87d2c01fdd731d))


### Miscellaneous Chores

* add release:ai task to move the AI tag ([b88557f](https://github.com/equinor/prisma-decision/commit/b88557faf07c8377b2a2cf852f9a6b6e806f55b0))
* **api:** read GitHub App IDs from appsettings ([e452a91](https://github.com/equinor/prisma-decision/commit/e452a918d776f9e194d52d8d473fdb0383f2c5c1))
* **api:** read GitHub App IDs from appsettings ([b5ee8ae](https://github.com/equinor/prisma-decision/commit/b5ee8ae01d1572d7a501ac819152a5f989203500))
* **deps:** Bump the pip group across 1 directory with 3 updates ([#232](https://github.com/equinor/prisma-decision/issues/232)) ([b4ada06](https://github.com/equinor/prisma-decision/commit/b4ada06c61eefdaf0d6fd71acc8d970fd75b4c6e))
* **deps:** Bump uvicorn from 0.35.0 to 0.54.0 in /prisma-api/solver ([#168](https://github.com/equinor/prisma-decision/issues/168)) ([3a715ec](https://github.com/equinor/prisma-decision/commit/3a715ec0254b36dc3e194223b837fcc25a149a40))
