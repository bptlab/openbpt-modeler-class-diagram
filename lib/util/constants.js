export const MODELER_PREFIX = "cd";
export const MODELER_DI_PREFIX = `${MODELER_PREFIX}Di`;
export const MODELER_NAMESPACE = `http://bpt-lab.org/schemas/${MODELER_PREFIX}`;
export const MODELER_DI_NAMESPACE = `http://bpt-lab.org/schemas/${MODELER_DI_PREFIX}`;
export const ASSOCIATION_TYPES = Object.freeze({
  STANDARD: "standard",
  GENERALIZATION: "generalization",
  AGGREGATION: "aggregation",
  COMPOSITION: "composition",
});

// Version of the diagram interchange format written by this modeler (see cdDi:Diagram#formatVersion).
// Version 2: every external label has its own DiagramLabel, tagged with its label attribute.
// Multiplicity labels without a DiagramLabel are hidden.
export const DIAGRAM_FORMAT_VERSION = 2;
