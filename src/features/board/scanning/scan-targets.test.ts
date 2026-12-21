import { assertDefined } from "@shared/testing/assert-defined";
import { afterEach, describe, expect, test } from "vitest";
import { listScanGroups } from "./scan-targets";

function mountScope(html: string): HTMLElement {
  const scope = document.createElement("div");
  scope.innerHTML = html;
  document.body.append(scope);

  return scope;
}

function readItemNames(scope: HTMLElement, startAt?: HTMLElement): string[][] {
  return listScanGroups(scope, startAt).map((group) =>
    group.items.map((item) => item.textContent),
  );
}

function findStart(scope: HTMLElement): HTMLElement {
  const start = scope.querySelector<HTMLElement>("#start");
  assertDefined(start);

  return start;
}

describe("listScanGroups", () => {
  let scope: HTMLElement;

  afterEach(() => {
    scope.remove();
  });

  test("lists the buttons of each group in document order", () => {
    scope = mountScope(`
      <div data-scan-group><button>play</button></div>
      <div data-scan-group>
        <button>yes</button>
        <div role="button">no</div>
      </div>
    `);

    expect(readItemNames(scope)).toEqual([["play"], ["yes", "no"]]);
  });

  test("lists groups marked last after the others", () => {
    scope = mountScope(`
      <div data-scan-group="last"><button>backspace</button></div>
      <div data-scan-group="last"><button>hello</button></div>
      <div data-scan-group><button>yes</button></div>
      <div data-scan-group><button>home</button></div>
    `);

    expect(readItemNames(scope)).toEqual([
      ["yes"],
      ["home"],
      ["backspace"],
      ["hello"],
    ]);
  });

  test("starts at the given group and wraps around to the ones before it", () => {
    scope = mountScope(`
      <div data-scan-group="last"><button>backspace</button></div>
      <div data-scan-group><button>yes</button></div>
      <div data-scan-group id="start"><button>more</button></div>
    `);

    expect(readItemNames(scope, findStart(scope))).toEqual([
      ["more"],
      ["backspace"],
      ["yes"],
    ]);
  });

  test("starts at the next available group when the given one is empty", () => {
    scope = mountScope(`
      <div data-scan-group><button>yes</button></div>
      <div data-scan-group id="start"><button disabled>back</button></div>
      <div data-scan-group><button>more</button></div>
    `);

    expect(readItemNames(scope, findStart(scope))).toEqual([["more"], ["yes"]]);
  });

  test("starts at the first group when the given one is gone", () => {
    scope = mountScope(`
      <div data-scan-group><button>yes</button></div>
      <div data-scan-group id="start"><button>more</button></div>
    `);
    const removed = findStart(scope);
    removed.remove();

    expect(readItemNames(scope, removed)).toEqual([["yes"]]);
  });

  test("ignores buttons outside a group", () => {
    scope = mountScope(`
      <button>settings</button>
      <div data-scan-group><button>yes</button></div>
    `);

    expect(readItemNames(scope)).toEqual([["yes"]]);
  });

  test("skips disabled buttons", () => {
    scope = mountScope(`
      <div data-scan-group>
        <button disabled>back</button>
        <div role="button" aria-disabled="true">suggestion</div>
        <button>home</button>
      </div>
    `);

    expect(readItemNames(scope)).toEqual([["home"]]);
  });

  test("skips buttons that are not rendered or not visible", () => {
    scope = mountScope(`
      <div data-scan-group>
        <button style="display: none">removed</button>
        <button style="visibility: hidden">hidden</button>
        <span hidden><button>inside hidden</button></span>
        <button>shown</button>
      </div>
    `);

    expect(readItemNames(scope)).toEqual([["shown"]]);
  });

  test("skips groups with nothing to scan", () => {
    scope = mountScope(`
      <div data-scan-group><button disabled>play</button></div>
      <div data-scan-group></div>
      <div data-scan-group><button>yes</button></div>
    `);

    expect(readItemNames(scope)).toEqual([["yes"]]);
  });
});
