import { forEach } from "min-dash";
import { ASSOCIATION_TYPES } from "../util/constants";

// Multiplicity rules of associations:
// - Generalizations have no multiplicities.
// - All other associations always have both multiplicities. A multiplicity that is not
//   specified otherwise (e.g., because its label was removed) is the default `*`.

export const MULTIPLICITY_ATTRIBUTES = [
  "sourceMultiplicity",
  "targetMultiplicity",
];

export const DEFAULT_MULTIPLICITY = "*";

const MULTIPLICITY_PATTERN = /^(\*|(\d+(\.\.(\*|\d+))?))$/;

export function isMultiplicityAttribute(attribute) {
  return MULTIPLICITY_ATTRIBUTES.includes(attribute);
}

export function isValidMultiplicity(text) {
  return MULTIPLICITY_PATTERN.test(text);
}

export function hasMultiplicities(associationType) {
  return associationType !== ASSOCIATION_TYPES.GENERALIZATION;
}

/**
 * Returns the multiplicity changes that the given association needs
 * to follow the rules above when it has the given association type.
 *
 * @param {Object} businessObject the association
 * @param {string} associationType
 *
 * @return {Object} the changed multiplicity attributes, with `undefined` for removed ones
 */
export function getMultiplicityChanges(businessObject, associationType) {
  const changes = {};

  MULTIPLICITY_ATTRIBUTES.forEach((attribute) => {
    const value = businessObject.get(attribute);

    if (!hasMultiplicities(associationType)) {
      if (value !== undefined) {
        changes[attribute] = undefined;
      }
    } else if (!value) {
      changes[attribute] = DEFAULT_MULTIPLICITY;
    }
  });

  return changes;
}

/**
 * Applies the multiplicity rules to the given association directly, i.e.,
 * outside of the command stack. Only use it for associations that are not
 * part of the diagram yet (creation, import, paste).
 */
export function normalizeMultiplicities(businessObject) {
  forEach(
    getMultiplicityChanges(
      businessObject,
      businessObject.get("associationType"),
    ),
    (value, attribute) => businessObject.set(attribute, value),
  );
}
