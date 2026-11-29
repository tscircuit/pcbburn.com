import {
  generateLightBurnSvg,
  type LightBurnProject,
  ShapeBase,
  ShapeGroup,
} from "lbrnts"
import { LIGHTBURN_COLORS } from "./lightburn-cut-settings"

const TOOL_1_INDEX = 30
const TOOL_1_COLOR = "#F36926"
const CANDIDATE_PREVIEW_INDEXES = [
  24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4,
  3, 2, 1, 0,
]

export const generateLightBurnSvgForPreview = (
  project: LightBurnProject,
): string => {
  const allShapes: ShapeBase[] = []
  const pendingNodes: unknown[] = [...project.children]

  while (pendingNodes.length > 0) {
    const current = pendingNodes.pop()
    if (current instanceof ShapeGroup) {
      allShapes.push(current)
      for (const child of current.children) {
        pendingNodes.push(child)
      }
      continue
    }
    if (current instanceof ShapeBase) {
      allShapes.push(current)
    }
  }

  const toolingShapes: ShapeBase[] = []
  const usedCutIndexes: Record<number, boolean> = {}
  for (const shape of allShapes) {
    if (shape.cutIndex !== undefined) {
      usedCutIndexes[shape.cutIndex] = true
    }
    if (shape.cutIndex === TOOL_1_INDEX) {
      toolingShapes.push(shape)
    }
  }

  if (toolingShapes.length === 0) {
    return generateLightBurnSvg(project)
  }

  let previewIndex = 24
  for (const candidateIndex of CANDIDATE_PREVIEW_INDEXES) {
    if (!usedCutIndexes[candidateIndex]) {
      previewIndex = candidateIndex
      break
    }
  }
  const previewColor = LIGHTBURN_COLORS[previewIndex]

  for (const shape of toolingShapes) {
    shape.cutIndex = previewIndex
  }

  try {
    const renderedSvg = generateLightBurnSvg(project)
    return previewColor
      ? renderedSvg.replaceAll(previewColor, TOOL_1_COLOR)
      : renderedSvg
  } finally {
    for (const shape of toolingShapes) {
      shape.cutIndex = TOOL_1_INDEX
    }
  }
}
