import { ASSOCIATION_TYPES, MODELER_PREFIX } from "../util/constants";

// Association classes are modeled as an AssociationClassConnection from an association (source)
// to a class (target). An association has at most one association class, and a class is the
// association class of at most one association. Generalizations cannot have association classes.

export function isAssociationClassConnection(element) {
  return (
    !!element && element.type === `${MODELER_PREFIX}:AssociationClassConnection`
  );
}

/**
 * Returns the association class connections attached to the given association or class.
 *
 * @param {Element} element
 * @param {Element} [ignoredConnection] a connection to disregard, e.g., one that is being reconnected
 *
 * @return {Array<Element>}
 */
export function getAssociationClassConnections(element, ignoredConnection) {
  return [...(element.incoming || []), ...(element.outgoing || [])].filter(
    (connection) =>
      isAssociationClassConnection(connection) &&
      connection !== ignoredConnection,
  );
}

export function canHaveAssociationClass(element, ignoredConnection) {
  return (
    !!element &&
    element.type === `${MODELER_PREFIX}:Association` &&
    element.businessObject.associationType !==
      ASSOCIATION_TYPES.GENERALIZATION &&
    getAssociationClassConnections(element, ignoredConnection).length === 0
  );
}

export function canBeAssociationClass(element, ignoredConnection) {
  return (
    !!element &&
    element.type === `${MODELER_PREFIX}:Class` &&
    getAssociationClassConnections(element, ignoredConnection).length === 0
  );
}
