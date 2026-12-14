import { parseArgs } from "node:util";
import { renderChart, parseInputData } from "./index.js";
import { ChartType } from "./types.js";
import fs from "fs";
import path from "path";

function pkgVersion(): string {
  try {
    return JSON.parse(fs.readFileSync(path.join(path.dirname(fs.realpathSync(process.argv[1])), "..", "package.json"), "utf-8")).version;
  } catch {
    return "0.0.0";
  }
}

const HELP = `Usage: chart-term [options] [data...]

High-fidelity inline terminal charts, sparklines, line plots, and bar graphs with Unicode Braille and Truecolor gradients.

Arguments:
  data                   Numeric data points, file path, or JSON input

Options:
  -v, --version          Output current version
  -h, --help             display help for command
  -t, --type <type>      Chart type (line, sparkline, bar, hbar, hist, progress) (default: "auto")
  -c, --color <color>    Color or gradient (cyan, green, yellow, magenta, red, blue, rainbow, gradient, or hex #rrggbb) (default: "cyan")
  -H, --height <number>  Chart height in lines
  -W, --width <number>   Chart width in characters
  --title <string>       Chart title header
  --xlabel <string>      X-axis label
  --ylabel <string>      Y-axis label
  --min <number>         Minimum value for scaling
  --max <number>         Maximum value for scaling
  --sort <order>         Sort order for bar charts (asc, desc, none) (default: "none")
  --percent              Show percentage indicators
  --bins <number>        Number of bins for histogram (default: 8)`;

async function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let data = "";
    if (process.stdin.isTTY) {
      resolve("");
      return;
    }

    process.stdin.setEncoding("utf-8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => {
      resolve(data.trim());
    });
    setTimeout(() => {
      if (!data) resolve("");
    }, 100);
  });
}

async function main() {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      allowPositionals: true,
      options: {
        version: { type: "boolean", short: "v" },
        help: { type: "boolean", short: "h" },
        type: { type: "string", short: "t", default: "auto" },
        color: { type: "string", short: "c", default: "cyan" },
        height: { type: "string", short: "H" },
        width: { type: "string", short: "W" },
        title: { type: "string" },
        xlabel: { type: "string" },
        ylabel: { type: "string" },
        min: { type: "string" },
        max: { type: "string" },
        sort: { type: "string", default: "none" },
        percent: { type: "boolean", default: false },
        bins: { type: "string", default: "8" },
      },
    });
  } catch (err: any) {
    console.error(`error: ${err.message}`);
    console.error(`\n${HELP}`);
    process.exit(1);
  }
  const values: any = parsed!.values;
  const dataArgs = parsed!.positionals as string[];

  if (values.version) {
    console.log(pkgVersion());
    return;
  }
  if (values.help) {
    console.log(HELP);
    return;
  }

  const options = {
    type: values.type,
    color: values.color,
    height: values.height !== undefined ? parseInt(values.height, 10) : undefined,
    width: values.width !== undefined ? parseInt(values.width, 10) : undefined,
    title: values.title,
    xlabel: values.xlabel,
    ylabel: values.ylabel,
    min: values.min !== undefined ? parseFloat(values.min) : undefined,
    max: values.max !== undefined ? parseFloat(values.max) : undefined,
    sort: values.sort,
    percent: values.percent,
    bins: parseInt(values.bins, 10),
  };

  try {
    let rawInput = "";

    if (dataArgs && dataArgs.length > 0) {
      // Check if first arg is an existing file
      if (dataArgs.length === 1 && fs.existsSync(dataArgs[0])) {
        rawInput = fs.readFileSync(dataArgs[0], "utf-8");
      } else {
        rawInput = dataArgs.join(" ");
      }
    } else {
      rawInput = await readStdin();
    }

    if (!rawInput) {
      console.log(HELP);
      process.exit(1);
    }

    const chartType = options.type === "auto" ? undefined : (options.type as ChartType);

    const result = renderChart(rawInput, {
      type: chartType,
      color: options.color,
      height: options.height,
      width: options.width,
      title: options.title,
      xlabel: options.xlabel,
      ylabel: options.ylabel,
      min: options.min,
      max: options.max,
      sort: options.sort,
      showPercent: options.percent,
      bins: options.bins,
    });

    console.log(result);
  } catch (err: any) {
    console.error(`\x1b[31mError: ${err.message || err}\x1b[0m`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
