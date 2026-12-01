import { getBusinessObject, is } from "../util/Util";
import { getLabel } from "../modeling/LabelUtil";
import { MODELER_PREFIX } from "../util/constants";

// Layout of expanded classes: title section, divider, attribute section
export const CLASS_LABEL_PADDING = 5;
const CLASS_DIVIDER_STROKE_WIDTH = 2;
const DEFAULT_CLASS_TITLE_HEIGHT = 30;
const DEFAULT_CLASS_ATTRIBUTES_HEIGHT = 58;

function getColor(element) {
  const bo = getBusinessObject(element);

  return bo.color || element.color;
}

function getDi(element) {
  return getBusinessObject(element).di;
}

export function getFillColor(element, defaultColor) {
  return (
    getColor(element) ||
    getDi(element).get("bioc:fill") ||
    defaultColor ||
    "white"
  );
}

export function getStrokeColor(element, defaultColor) {
  return (
    getColor(element) ||
    getDi(element).get("bioc:stroke") ||
    defaultColor ||
    "black"
  );
}

export function getTitleLabelOptions(element, padding, width = element.width) {
  return {
    box: {
      width,
    },
    padding,
    align: "center-top",
    style: {
      fill: element.color === "black" ? "white" : "black",
    },
  };
}

export function getAttributeLabelOptions(
  element,
  padding,
  width = element.width,
) {
  return {
    box: {
      width,
    },
    padding,
    align: "left-top",
    style: {
      fill: element.color === "black" ? "white" : "black",
    },
  };
}

const visibilityToStringMap = {
  public: "+",
  private: "-",
  protected: "#",
  package: "~",
  none: "",
};

export function getAttributesLabelString(attributes) {
  const attributeStrings = attributes.map((attr) => {
    return `${visibilityToStringMap[attr.visibility] || ""} ${attr.name}: ${attr.type}`.trim();
  });
  return attributeStrings.join("\n");
}

export function isExpandedClass(element) {
  return (
    !!element &&
    !element.labelTarget &&
    is(element, `${MODELER_PREFIX}:Class`) &&
    !!getBusinessObject(element).expanded
  );
}

/**
 * Computes the height an expanded class needs to fit its name and attributes.
 *
 * @param {Object} element a class shape or its business object
 * @param {TextRenderer} textRenderer
 * @param {number} [width] the width to lay out the text for, defaults to the element's width
 *
 * @return {number}
 */
export function computeClassHeight(
  element,
  textRenderer,
  width = element.width,
) {
  const businessObject = getBusinessObject(element);

  // measure title
  const titleText = getLabel(element);
  let titleHeight = DEFAULT_CLASS_TITLE_HEIGHT;

  if (titleText) {
    titleHeight = textRenderer.getDimensions(
      titleText,
      getTitleLabelOptions(element, CLASS_LABEL_PADDING, width),
    ).height;
  }

  // measure attributes
  let attributesHeight = DEFAULT_CLASS_ATTRIBUTES_HEIGHT;

  if (businessObject.attributes && businessObject.attributes.length > 0) {
    attributesHeight = textRenderer.getDimensions(
      getAttributesLabelString(businessObject.attributes),
      getAttributeLabelOptions(element, CLASS_LABEL_PADDING, width),
    ).height;
  }

  return Math.ceil(titleHeight + CLASS_DIVIDER_STROKE_WIDTH + attributesHeight);
}
