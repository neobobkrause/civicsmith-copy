/* SCREENS as the tests hand it to the shell's own functions (boot, interfacePage, interfaceScript), held unstated on purpose: the contradiction
   screen hands its constants `K` as a part, and screens-document's `COMMON.later` states a typed parameter, which interface-shell's stated Screen
   (each part a ScreenFn, `(...args: unknown[]) => unknown`) does not yet take. Waits on interface-shell stating its screen contract (ARCH #73;
   decisions 2189 and "A conversion leaves unstated what a provider cannot yet take"). */
import { SCREENS } from "../../../src/screens-inquiry/index.mjs";

/** @type {any} */
export const SHELL_SCREENS = SCREENS;
