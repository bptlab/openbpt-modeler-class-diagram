import CustomTreeWalker from "./CustomTreeWalker";

export function importDiagram(modeler, definitions, rootDiagram) {
  let importer;
  let eventBus;
  let translate;

  const warnings = [];

  /**
   * Walk the diagram semantically, importing (=drawing)
   * all elements you encounter.
   */
  function render(definitions, rootDiagram) {
    const visitor = {
      root: function (element) {
        return importer.add(element);
      },
      element: function (element, parentShape) {
        return importer.add(element, parentShape);
      },
      error: function (message, context) {
        warnings.push({ message: message, context: context });
      },
    };

    const walker = new CustomTreeWalker(visitor, translate);

    // traverse xml document model,
    // starting at definitions
    walker.handleDefinitions(definitions, rootDiagram);
  }

  return new Promise(function (resolve, reject) {
    try {
      importer = modeler.get("customImporter");
      eventBus = modeler.get("eventBus");
      translate = modeler.get("translate");

      eventBus.fire("import.render.start", { definitions: definitions });

      render(definitions, rootDiagram);

      eventBus.fire("import.render.complete", {
        error: null,
        warnings: warnings,
      });

      return resolve({ warnings: warnings });
    } catch (e) {
      // keep the warnings collected so far, e.g., elements that failed to import
      e.warnings = warnings;

      if (eventBus) {
        eventBus.fire("import.render.complete", {
          error: e,
          warnings: warnings,
        });
      }

      return reject(e);
    }
  });
}
