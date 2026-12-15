#!/usr/bin/env node
// Command line: node src/cli.js INPUT.json [--validate PLANS.json]

import { loadInput } from "./model.js";
import { checkOutput, formatOutput, planDay } from "./runner.js";

const USAGE = "usage: node src/cli.js INPUT.json [--validate PLANS.json]";

function main(args) {
  const [inputPath, flag, plansPath, ...extra] = args;
  const validating = flag === "--validate" && plansPath !== undefined;
  if (inputPath === undefined || inputPath.startsWith("-") || (flag !== undefined && !validating) || extra.length > 0) {
    console.error(USAGE);
    return 2;
  }

  try {
    const data = readJsonFile(inputPath);

    if (!validating) {
      console.log(formatOutput(planDay(data)));
      return 0;
    }

    const errors = checkOutput(readJsonFile(plansPath), data);
    if (errors.length > 0) {
      console.log("REJECTED");
      for (const error of errors) {
        console.log(`  - ${error}`);
      }
      return 1;
    }
    console.log("ACCEPTED");
    return 0;
  } catch (error) {
    // A missing file or bad input: one clear line instead of a stack trace.
    console.error(`error: ${error.message}`);
    return 2;
  }
}

/** Read a JSON file, turning "not found" and "not JSON" into one-line messages. */
function readJsonFile(path) {
  try {
    return loadInput(path);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(`cannot read ${path}: no such file`);
    }
    if (error instanceof SyntaxError) {
      throw new Error(`cannot read ${path}: not valid JSON (${error.message})`);
    }
    throw new Error(`cannot read ${path}: ${error.message}`);
  }
}

process.exitCode = main(process.argv.slice(2));
