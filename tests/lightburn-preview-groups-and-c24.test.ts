import { expect, test } from "bun:test"
import { LightBurnProject, ShapeGroup, ShapePath } from "lbrnts"
import { generateLightBurnSvgForPreview } from "../lib/helpers/generate-lightburn-svg-for-preview"

test("generateLightBurnSvgForPreview recolors T1 shapes inside ShapeGroups and preserves existing C24 layers", () => {
  const groupedToolShape = new ShapePath({
    cutIndex: 30,
    verts: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ],
    prims: [
      { type: 0 },
      { type: 0 },
      { type: 0 },
      { type: 0 },
    ],
    isClosed: true,
  })
  const group = new ShapeGroup()
  group.children.push(groupedToolShape)
  const c24Shape = new ShapePath({
    cutIndex: 24,
    verts: [
      { x: 20, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 10 },
      { x: 20, y: 10 },
    ],
    prims: [
      { type: 0 },
      { type: 0 },
      { type: 0 },
      { type: 0 },
    ],
    isClosed: true,
  })

  const project = new LightBurnProject()
  project.children.push(group, c24Shape)

  const svg = generateLightBurnSvgForPreview(project)
  expect(svg).toContain("#F36926")
  expect(svg).toContain("#FF80C0")
  expect(groupedToolShape.cutIndex).toBe(30)
  expect(c24Shape.cutIndex).toBe(24)
})
