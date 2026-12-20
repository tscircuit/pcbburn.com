import { afterEach, describe, expect, test } from "bun:test"
import {
  applyCutSettingVisibility,
  getExistingCutSettings,
} from "../lib/helpers/lightburn-cut-settings"
import {
  IDENTITY_MATRIX,
  computeFitTransform,
} from "../lib/helpers/svg-transform"

type MockElement = {
  tagName: string
  attrs: Record<string, string>
  children: MockElement[]
  getAttribute: (name: string) => string | null
  setAttribute: (name: string, value: string) => void
  getElementsByTagName: (tagName: string) => {
    item: (index: number) => MockElement | null
    length: number
    [Symbol.iterator]: () => IterableIterator<MockElement>
  }
  querySelector: (selector: string) => MockElement | null
  querySelectorAll: (selector: string) => MockElement[]
}

const createMockElement = (
  tagName: string,
  attrs: Record<string, string> = {},
  children: MockElement[] = [],
): MockElement => {
  const el: MockElement = {
    tagName,
    attrs: { ...attrs },
    children,
    getAttribute(name: string) {
      return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null
    },
    setAttribute(name: string, value: string) {
      this.attrs[name] = value
    },
    getElementsByTagName(name: string) {
      const matched: MockElement[] = []
      const visit = (node: MockElement) => {
        for (const child of node.children) {
          if (child.tagName === name) matched.push(child)
          visit(child)
        }
      }
      visit(this)
      return {
        length: matched.length,
        item: (index: number) => matched[index] ?? null,
        [Symbol.iterator]: () => matched[Symbol.iterator](),
      }
    },
    querySelector() {
      return null
    },
    querySelectorAll(selector: string) {
      if (selector !== "[stroke], [fill]") return []
      const matched: MockElement[] = []
      const visit = (node: MockElement) => {
        for (const child of node.children) {
          if (
            Object.hasOwn(child.attrs, "stroke") ||
            Object.hasOwn(child.attrs, "fill")
          ) {
            matched.push(child)
          }
          visit(child)
        }
      }
      visit(this)
      return matched
    },
  }
  return el
}

const originalWindow = (globalThis as any).window
const originalDOMParser = (globalThis as any).DOMParser
const originalXMLSerializer = (globalThis as any).XMLSerializer

afterEach(() => {
  if (originalWindow === undefined) {
    Reflect.deleteProperty(globalThis, "window")
  } else {
    ;(globalThis as any).window = originalWindow
  }
  if (originalDOMParser === undefined) {
    Reflect.deleteProperty(globalThis, "DOMParser")
  } else {
    ;(globalThis as any).DOMParser = originalDOMParser
  }
  if (originalXMLSerializer === undefined) {
    Reflect.deleteProperty(globalThis, "XMLSerializer")
  } else {
    ;(globalThis as any).XMLSerializer = originalXMLSerializer
  }
})

describe("getExistingCutSettings", () => {
  test("ignores cut settings with missing, blank, negative, or non-integer index and blank names", () => {
    ;(globalThis as any).window = {}
    ;(globalThis as any).DOMParser = class {
      parseFromString() {
        return createMockElement("root", {}, [
          createMockElement("CutSetting", { type: "Cut" }, [
            createMockElement("index", {}), // missing Value -> null
            createMockElement("name", { Value: "Missing Value" }),
          ]),
          createMockElement("CutSetting", { type: "Cut" }, [
            createMockElement("index", { Value: "   " }), // blank -> Number("   ") === 0
            createMockElement("name", { Value: "Blank Index" }),
          ]),
          createMockElement("CutSetting", { type: "Cut" }, [
            createMockElement("index", { Value: "-1" }),
            createMockElement("name", { Value: "Negative Index" }),
          ]),
          createMockElement("CutSetting", { type: "Cut" }, [
            createMockElement("index", { Value: "1.5" }),
            createMockElement("name", { Value: "Fractional Index" }),
          ]),
          createMockElement("CutSetting", { type: "Cut" }, [
            createMockElement("index", { Value: "2" }),
            createMockElement("name", { Value: "   " }),
          ]),
          createMockElement("CutSetting", { type: "Scan" }, [
            createMockElement("index", { Value: "6" }),
            createMockElement("name", { Value: "Copper Fill" }),
          ]),
        ])
      }
    }

    expect(getExistingCutSettings("<LightBurnProject/>")).toEqual([
      { index: 6, name: "Copper Fill", type: "Scan" },
    ])
  })
})

describe("applyCutSettingVisibility", () => {
  test("hides elements whose stroke or fill color has surrounding whitespace", () => {
    const pathEl = createMockElement("path", { stroke: " #ff0000 " })
    const svgRoot = createMockElement("svg", {}, [pathEl])
    ;(globalThis as any).window = {}
    ;(globalThis as any).DOMParser = class {
      parseFromString() {
        return {
          documentElement: svgRoot,
          querySelector: () => null,
          querySelectorAll: (sel: string) => svgRoot.querySelectorAll(sel),
        }
      }
    }
    ;(globalThis as any).XMLSerializer = class {
      serializeToString() {
        return `<svg><path stroke="${pathEl.attrs.stroke}" display="${pathEl.attrs.display ?? ""}"/></svg>`
      }
    }

    const result = applyCutSettingVisibility("<svg/>", [2])
    expect(result).toContain('display="none"')
  })
})

describe("computeFitTransform", () => {
  test("returns IDENTITY_MATRIX for missing viewBox or negative/non-finite container or bbox sizes", () => {
    const validContainer = {
      clientWidth: 400,
      clientHeight: 200,
    } as HTMLElement

    expect(
      computeFitTransform(
        {
          viewBox: { baseVal: { width: 100, height: 100 } },
        } as unknown as SVGSVGElement,
        { clientWidth: -100, clientHeight: 200 } as HTMLElement,
      ),
    ).toEqual(IDENTITY_MATRIX)

    expect(
      computeFitTransform(
        {
          viewBox: {
            baseVal: { width: Number.POSITIVE_INFINITY, height: 100 },
          },
          getBBox: () => ({ width: -20, height: 50 }),
        } as unknown as SVGSVGElement,
        validContainer,
      ),
    ).toEqual(IDENTITY_MATRIX)

    expect(
      computeFitTransform(
        {
          viewBox: undefined,
          getBBox: () => ({ width: Number.NaN, height: 50 }),
        } as unknown as SVGSVGElement,
        validContainer,
      ),
    ).toEqual(IDENTITY_MATRIX)
  })
})
