# Changelog

## [0.0.2](https://github.com/kbizukov/ai-for-developers-project-386/compare/ai-for-developers-project-386-v0.0.1...ai-for-developers-project-386-v0.0.2) (2026-12-21)


### Features

* **deploy:** serve frontend from backend in a single Docker image ([cafb95c](https://github.com/kbizukov/ai-for-developers-project-386/commit/cafb95c7f51e59e41f66d8c1c79dbd3caa83cc2d))


### Miscellaneous Chores

* **release:** release as 0.0.2 ([63ed607](https://github.com/kbizukov/ai-for-developers-project-386/commit/63ed6075cae429ab9c171eaddf3098ab3f7c833a))

## 0.0.1 (2026-12-20)


### Features

* **api:** add booking window endpoint contract ([913cbdf](https://github.com/kbizukov/ai-for-developers-project-386/commit/913cbdff4b87853b6b461979bf16441ca15d385f)), closes [#8](https://github.com/kbizukov/ai-for-developers-project-386/issues/8)
* **api:** document health check in the API contract ([f8f0818](https://github.com/kbizukov/ai-for-developers-project-386/commit/f8f0818ef04037db68249601393ac9f2a5e5be44)), closes [#6](https://github.com/kbizukov/ai-for-developers-project-386/issues/6)
* **api:** let guests book a free slot ([08af3f4](https://github.com/kbizukov/ai-for-developers-project-386/commit/08af3f4569b124dfad4b0cdaa70cf3c29195b0e4)), closes [#9](https://github.com/kbizukov/ai-for-developers-project-386/issues/9)
* **api:** let the owner create meeting types ([2bb7e39](https://github.com/kbizukov/ai-for-developers-project-386/commit/2bb7e391fc5bf42d83caed23f9a62d0d1db4bc86)), closes [#7](https://github.com/kbizukov/ai-for-developers-project-386/issues/7)
* **api:** merge meeting types contract chain ([2e0f289](https://github.com/kbizukov/ai-for-developers-project-386/commit/2e0f289b9c8c012248d972cdc7e204efde912f34)), closes [#6](https://github.com/kbizukov/ai-for-developers-project-386/issues/6)
* **api:** refuse overlapping bookings with a conflict message ([c7a00d5](https://github.com/kbizukov/ai-for-developers-project-386/commit/c7a00d5320a0b64617e4fb0d5489c5f6543e5407)), closes [#10](https://github.com/kbizukov/ai-for-developers-project-386/issues/10)
* **api:** reject invalid booking requests with documented errors ([e86ab34](https://github.com/kbizukov/ai-for-developers-project-386/commit/e86ab34debbe1823e40a2277e91f3f4d1e07daa4)), closes [#11](https://github.com/kbizukov/ai-for-developers-project-386/issues/11)
* **api:** serve booking window dates from the server ([a30adeb](https://github.com/kbizukov/ai-for-developers-project-386/commit/a30adebcea475e1b4cdd4546db4959530150992b)), closes [#8](https://github.com/kbizukov/ai-for-developers-project-386/issues/8)
* **api:** serve meeting types through the generated contract ([f2455aa](https://github.com/kbizukov/ai-for-developers-project-386/commit/f2455aa5376d90ce88f67dd9d5563309712a9b64)), closes [#6](https://github.com/kbizukov/ai-for-developers-project-386/issues/6)
* **api:** show free slots calendar to guests ([2da8e1c](https://github.com/kbizukov/ai-for-developers-project-386/commit/2da8e1c3ceb40f802581d941862f55b8663f6426)), closes [#8](https://github.com/kbizukov/ai-for-developers-project-386/issues/8)
* **api:** show upcoming bookings to the owner ([0a8e1f7](https://github.com/kbizukov/ai-for-developers-project-386/commit/0a8e1f7c278c2c7f4ee9c94b0ab90011051a0aed)), closes [#12](https://github.com/kbizukov/ai-for-developers-project-386/issues/12)
* booking calendar API and UI ([e9f5825](https://github.com/kbizukov/ai-for-developers-project-386/commit/e9f5825d895e24957fcefb21ed6c6afa8e91c5a4))
* **frontend:** render calendar days from the booking window ([fa07394](https://github.com/kbizukov/ai-for-developers-project-386/commit/fa07394313b7acc451f6556a3960bdbaa89c98f5)), closes [#8](https://github.com/kbizukov/ai-for-developers-project-386/issues/8)


### Bug Fixes

* **api:** answer 400 for slots with a non-UUID meeting type id ([beb5966](https://github.com/kbizukov/ai-for-developers-project-386/commit/beb59660c84d3237bff67a180a93ca371030cd00)), closes [#8](https://github.com/kbizukov/ai-for-developers-project-386/issues/8)
* **api:** reject whitespace-only meeting title and guest name ([0f7d48f](https://github.com/kbizukov/ai-for-developers-project-386/commit/0f7d48f76db3b490c43eda02b961ed16691fa0bc)), closes [#7](https://github.com/kbizukov/ai-for-developers-project-386/issues/7) [#9](https://github.com/kbizukov/ai-for-developers-project-386/issues/9)
* **web:** guard booking confirmation without a meeting type title ([b7f0700](https://github.com/kbizukov/ai-for-developers-project-386/commit/b7f07003b9f651837dc3e05ef45e3666acd6cf50)), closes [#9](https://github.com/kbizukov/ai-for-developers-project-386/issues/9)
* **web:** return to the updated calendar with a notice after a 409 ([8ac1c51](https://github.com/kbizukov/ai-for-developers-project-386/commit/8ac1c51cc2b8bc2ffe7bdf046a858a438744c7d2)), closes [#10](https://github.com/kbizukov/ai-for-developers-project-386/issues/10)
* **web:** show one empty state when no slots are free in 14 days ([a8b6137](https://github.com/kbizukov/ai-for-developers-project-386/commit/a8b613725d4027ccfcef040e44a51e55315226c3)), closes [#8](https://github.com/kbizukov/ai-for-developers-project-386/issues/8)
