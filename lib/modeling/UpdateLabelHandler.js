import { getBusinessObject, is } from "../util/Util";
import {
  buildAssociationLabelId,
  getExternalLabel,
  getExternalLabelMid,
  getLabel,
  getLabelAttribute,
  isLabel,
  requiresExternalLabel,
  setLabel,
  DEFAULT_LABEL_SIZE,
} from "./LabelUtil";
import {
  DEFAULT_MULTIPLICITY,
  isMultiplicityAttribute,
  isValidMultiplicity,
} from "./MultiplicityUtil";
import { MODELER_PREFIX } from "../util/constants";

const NULL_DIMENSIONS = {
  width: 0,
  height: 0,
};

/**
 * Updates the attribute shown by a label (e.g., the name of a class, or the name or a
 * multiplicity of an association).
 *
 * The edited attribute is `hints.editedAttribute` or, if not given, the label attribute of the
 * element (see `getLabelAttribute`). Associations have several external labels: the one showing
 * the edited attribute is created, resized or removed as needed.
 */
export default class UpdateLabelHandler {
  constructor(modeling, textRenderer) {
    this._modeling = modeling;
    this._textRenderer = textRenderer;
  }

  preExecute(context) {
    const { element, newLabel } = context;
    const businessObject = element.businessObject;

    // Decide on the edited attribute once, so that all phases (and redo) use the same one
    const editedAttribute =
      (context.hints && context.hints.editedAttribute) ||
      getLabelAttribute(element);
    context.hints = { ...context.hints, editedAttribute };

    // Create external label if necessary
    if (
      !editedAttribute ||
      isLabel(element) ||
      !requiresExternalLabel(element) ||
      isEmptyText(newLabel) ||
      getExternalLabel(element, editedAttribute)
    ) {
      return;
    }

    // Do not show a label for an invalid multiplicity, the multiplicity stays unchanged
    if (
      isAssociationMultiplicity(element, editedAttribute) &&
      !isValidMultiplicity(newLabel)
    ) {
      return;
    }

    const paddingTop = 7;
    let labelCenter = getExternalLabelMid(element);
    labelCenter = {
      x: labelCenter.x,
      y: labelCenter.y + paddingTop,
    };

    const labelId = is(element, `${MODELER_PREFIX}:Association`)
      ? buildAssociationLabelId(businessObject.id, editedAttribute)
      : businessObject.id + "_label";

    const labelDimensions = this._textRenderer.getExternalLabelBounds(
      DEFAULT_LABEL_SIZE,
      newLabel,
    );

    this._modeling.createLabel(element, labelCenter, {
      id: labelId,
      labelAttribute: editedAttribute,
      businessObject: businessObject,
      width: labelDimensions.width,
      height: labelDimensions.height,
    });
  }

  execute(context) {
    const { element, newLabel } = context;
    const editedAttribute = context.hints.editedAttribute;

    if (!editedAttribute) {
      return [];
    }

    // Keep the raw old value, so that revert restores exactly that (e.g., no value at all)
    const oldLabel = getBusinessObject(element).get(editedAttribute);
    context.oldLabel = oldLabel;

    let text = newLabel;

    // Associations always have multiplicities (except generalizations, which have no
    // multiplicity labels): a cleared multiplicity falls back to the default, and an
    // invalid one stays unchanged
    if (isAssociationMultiplicity(element, editedAttribute)) {
      if (isEmptyText(text)) {
        text = DEFAULT_MULTIPLICITY;
      } else if (!isValidMultiplicity(text)) {
        text = oldLabel;
      }
    }

    setLabel(element, text, editedAttribute);

    return this.getChangedElements(element, editedAttribute);
  }

  postExecute(context) {
    const { element, newLabel } = context;
    let { newBounds } = context;
    const hints = context.hints || {};

    // The external label showing the edited attribute.
    // Internal labels (e.g., of classes) need no update here.
    const label = isLabel(element)
      ? element
      : getExternalLabel(element, hints.editedAttribute);

    if (!label) {
      return;
    }

    // Remove now empty labels
    if (isEmptyText(newLabel)) {
      if (hints.removeShape !== false) {
        this._modeling.removeShape(label, { unsetLabel: false });
      }
      return;
    }

    const text = getLabel(label);

    // resize element based on label _or_ pre-defined bounds
    if (typeof newBounds === "undefined") {
      newBounds = this._textRenderer.getExternalLabelBounds(label, text);
    }

    // setting newBounds to false or _null_ will
    // disable the postExecute resize operation
    if (newBounds) {
      this._modeling.resizeShape(label, newBounds, NULL_DIMENSIONS);
    }
  }

  revert(context) {
    const { element, oldLabel } = context;
    const editedAttribute = context.hints.editedAttribute;

    if (!editedAttribute) {
      return [];
    }

    setLabel(element, oldLabel, editedAttribute);

    return this.getChangedElements(element, editedAttribute);
  }

  getChangedElements(element, editedAttribute) {
    const labelTarget = element.labelTarget || element;
    const label = isLabel(element)
      ? element
      : getExternalLabel(element, editedAttribute);

    return label ? [labelTarget, label] : [labelTarget];
  }
}

UpdateLabelHandler.$inject = ["modeling", "textRenderer"];

function isEmptyText(text) {
  return !text || !text.trim();
}

function isAssociationMultiplicity(element, attribute) {
  return (
    is(element, `${MODELER_PREFIX}:Association`) &&
    isMultiplicityAttribute(attribute)
  );
}
