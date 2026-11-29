"use strict";

const config = require("../src/config");
const { persistence } = require("../src/jobs/persistence");
const { cleanupTransientFiles } = require("../src/jobs/store");

const jobs = persistence.loadJobs();
const result = cleanupTransientFiles({
  jobs,
  dataDir: config.DATA_DIR,
  aggressive: true,
});

console.log(JSON.stringify(result, null, 2));
