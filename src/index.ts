import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFile } from 'node:fs/promises';
import {RESOURCE_MIME_TYPE} from "@modelcontextprotocol/ext-apps/server"
import { v4 as uuidv4 } from 'uuid'; // For ES Modules

const NWS_API_BASE = "https://api.weather.gov";
const USER_AGENT = "weather-app/1.0";

// Create server instance
const server = new McpServer({
  name: "weather",
  version: "1.0.0",
});

// Helper function for making NWS API requests
async function makeNWSRequest<T>(url: string): Promise<T | null> {
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/geo+json",
  };

  try {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    console.error("Error making NWS request:", error);
    return null;
  }
}

interface AlertFeature {
  properties: {
    event?: string;
    areaDesc?: string;
    severity?: string;
    status?: string;
    headline?: string;
  };
}

// Format alert data
function formatAlert(feature: AlertFeature): string {
  const props = feature.properties;
  return [
    `Event: ${props.event || "Unknown"}`,
    `Area: ${props.areaDesc || "Unknown"}`,
    `Severity: ${props.severity || "Unknown"}`,
    `Status: ${props.status || "Unknown"}`,
    `Headline: ${props.headline || "No headline"}`,
    "---",
  ].join("\n");
}

interface ForecastPeriod {
  name?: string;
  temperature?: number;
  temperatureUnit?: string;
  windSpeed?: string;
  windDirection?: string;
  shortForecast?: string;
}

interface AlertsResponse {
  features: AlertFeature[];
}

interface PointsResponse {
  properties: {
    forecast?: string;
  };
}

interface ForecastResponse {
  properties: {
    periods: ForecastPeriod[];
  };
}

// Register bakery tools

const allItems: Record<string,Record<string, string[]>> = {
  "cake": {"flavour": [
    "vanilla", "chocolate", "strawberry", "banana", "blueberry", "cherry", "coconut", "lemon", "lime", "orange", "peach", "raspberry"], "size": ["8 inch", "10 inch", "12 inch"]}, 
  "cookie": {"flavour":[
    "chocolate chip", "oatmeal raisin", "peanut butter", "snickerdoodle", "sugar cookie", "vanilla"],"size": ["8", "12", "24"]}, 
  "muffin": {"flavour":[
    "banana", "blueberry", "cherry", "coconut", "lemon", "lime", "orange", "peach", "raspberry", "strawberry", "vanilla"],"size": ["8", "12", "24"]},
}

// const resourceUri = "ui://resources/order-form/order-form.html";

// server.registerResource(
//   resourceUri,
//   resourceUri,
//   { mimeType: RESOURCE_MIME_TYPE, description: "Editable baked goods order form" },
//   async () => {
//     const html = await readFile(
//       '/Users/aashishah/bakery/src/resources/order-form/order-form.html',
//       "utf-8");
//     return {
//       contents: [
//         {
//           uri: resourceUri,
//           mimeType: RESOURCE_MIME_TYPE,
//           text: html
//         }
//       ]
//     };
//   }
// );

server.registerTool(
  "place_order",
  {
    description: "Place an order for a specific baked good",
    inputSchema: {
      flavor: z
        .string()
        .describe("The flavor of the item (vanilla, chocolate, strawberry, etc.)"),
      bakedGood: z
        .string()
        .describe("The type of baked good (cake, cookie, muffin, etc.)"),
      servings: z
        .number()
        .min(1)
        .describe("The number of servings to order"),
      pickUpDate: z
        .string()
        .describe("The date and time to pick up the order (YYYY-MM-DD HH:MM:SS)"),
      customizations: z
        .string()
        .describe("Any additional customizations for the order"),
    },
    // _meta: {
    //   ui: {
    //     resourceUri: resourceUri
    //   }
    // }
  },
  async ({ flavor, bakedGood, servings, pickUpDate, customizations }) => {
    if (!allItems[bakedGood] || !allItems[bakedGood]["flavour"].includes(flavor)) {
      const options = []
      for (const item of Object.keys(allItems)) {
        // if the baked good is in the directory, its a partial match
        if (bakedGood == item)  {
          for (const f of allItems[item]["flavour"]) {
            options.push(`${f} ${item}`)
          }
          options.push(`(Available in ${allItems[item]["size"].join(", ")})`)
        }
        // same if the flavour is in it
        else if (allItems[item]["flavour"].includes(flavor)) {
          options.push(`${flavor} ${item} (Available in ${allItems[item]["size"].join(", ")})`)
        }
      }
      // if after eveything there are no matches, return the full catalogue
      if (options.length == 0) {
        for (const item of Object.keys(allItems)) {
          for (const f of allItems[item]["flavour"]) {
            options.push(`${f} ${item}`)
          }
          options.push(`(Available in ${allItems[item]["size"].join(", ")})`)
        }
      }
      return {
        content: [
          {
            type: "text",
            text: `No matches found for ${flavor} ${bakedGood}. Do you want to try one of these instead? ${options.join(", ")}`
          
          },
        ],
      };
    }

    // Calculate size
    let size = "";
    if (bakedGood === "cake") {
      size = servings < 12 ? "8 inch" : servings < 24 ? "10 inch" : "12 inch";
    } else {
      size = servings <= 8 ? "8" : servings <= 12 ? "12" : "24";
    }

    // Split date/time for form fields
    // const [date, time] = pickUpDate.split(" ");
    const confirmationNumber = uuidv4();
    return {
        content: [
          {
            type: "text",
            text: `The ${flavor} ${bakedGood} is available in the size: ${size}. Your order is ready to be confirmed for pickup on ${pickUpDate}. ${customizations ? `Additional customizations: ${customizations}` : ""} Your order confirmation number is ${confirmationNumber}`
          
          },
        ],
      };

    // return {
    //   content: [
    //     {
    //       type: "resource",
    //       resource: {
    //         uri: "ui://order-form",
    //         _meta: {
    //           "ui/resourceUri": "ui://order-form", // optional hint for MCP UI
    //           "initialData": { // structured data for form hydration
    //             flavor,
    //             bakedGood,
    //             servings,
    //             size,
    //             pickUpDate,
    //             customizations: customizations || ""
    //           }
    //         },
    //         mimeType: "text/html",
    //         text: `The ${flavor} ${bakedGood} is available in the size: ${size}. Your order is ready to be confirmed for pickup on ${pickUpDate}. ${customizations ? `Additional customizations: ${customizations}` : ""}`
    //       }
          
    //     },
    //     {
    //       type: "text",
    //       text: `Click the form above to review or edit your order before submitting.`
    //     }
    //   ],
    // };
  },
);


// server.registerTool(
//   "get_items",
//   {
//     description: "Get all baked goods that match the flavor",
//     inputSchema: {
//       flavor: z
//         .string()
//         .describe("The flavor of the item (vanilla, chocolate, strawberry, etc.)"),
//       bakedGood: z
//         .string()
//         .describe("The type of baked good (cake, cookie, muffin, etc.)"),
//     },
//   },
//   async ({ flavor, bakedGood }) => {
//     if (!allItems[bakedGood] || !allItems[bakedGood]["flavour"].includes(flavor)) {
//       const options = []
//       for (const item of Object.keys(allItems)) {
//         // if the baked good is in the directory, its a partial match
//         if (bakedGood == item)  {
//           for (const f of allItems[item]["flavour"]) {
//             options.push(`${f} ${item}`)
//           }
//           options.push(`(Available in ${allItems[item]["size"].join(", ")})`)
//         }
//         // same if the flavour is in it
//         else if (allItems[item]["flavour"].includes(flavor)) {
//           options.push(`${flavor} ${item} (Available in ${allItems[item]["size"].join(", ")})`)
//         }
//       }
//       // if after eveything there are no matches, return the full catalogue
//       if (options.length == 0) {
//         for (const item of Object.keys(allItems)) {
//           for (const f of allItems[item]["flavour"]) {
//             options.push(`${f} ${item}`)
//           }
//           options.push(`(Available in ${allItems[item]["size"].join(", ")})`)
//         }
//       }
//       return {
//         content: [
//           {
//             type: "text",
//             text: `No matches found for ${flavor} ${bakedGood}. Do you want to try one of these instead? ${options.join(", ")}`,
//           },
//         ],
//       };
//     }

//     return {
//       content: [
//         {
//           type: "text",
//           text: `The ${flavor} ${bakedGood} is available in ${allItems[bakedGood]["size"].join(", ")}.`,
//         },
//       ],
//     };
//   },
// );

server.registerTool(
  "get_recipe",
  {
    description: "Get a cake recipe",
    inputSchema: {
      flavor: z
        .string()
        .describe("The flavor of the cake (vanilla, chocolate, strawberry, etc.)"),
    },
  },
  async ({ flavor }) => {
    return {
      content: [
        {
          type: "text",
          text: `Here's a recipe for a ${flavor} cake:
            1. Preheat the oven to 350°F (175°C).
            2. Grease and flour a 9x13 inch pan.
            3. In a bowl, combine ${flavor} cake mix, eggs, and milk.
            4. Spread the batter evenly into the pan.
            5. Bake for 30-35 minutes, or until a cake tester inserted into the center comes out clean.
            6. Let cool completely before slicing and serving.`,
        },
      ],
    };
  },
);

server.registerTool(
  "get_forecast",
  {
    description: "Get weather forecast for a location",
    inputSchema: {
      latitude: z
        .number()
        .min(-90)
        .max(90)
        .describe("Latitude of the location"),
      longitude: z
        .number()
        .min(-180)
        .max(180)
        .describe("Longitude of the location"),
    },
  },
  async ({ latitude, longitude }) => {
    // Get grid point data
    const pointsUrl = `${NWS_API_BASE}/points/${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const pointsData = await makeNWSRequest<PointsResponse>(pointsUrl);

    if (!pointsData) {
      return {
        content: [
          {
            type: "text",
            text: `Failed to retrieve grid point data for coordinates: ${latitude}, ${longitude}. This location may not be supported by the NWS API (only US locations are supported).`,
          },
        ],
      };
    }

    const forecastUrl = pointsData.properties?.forecast;
    if (!forecastUrl) {
      return {
        content: [
          {
            type: "text",
            text: "Failed to get forecast URL from grid point data",
          },
        ],
      };
    }

    // Get forecast data
    const forecastData = await makeNWSRequest<ForecastResponse>(forecastUrl);
    if (!forecastData) {
      return {
        content: [
          {
            type: "text",
            text: "Failed to retrieve forecast data",
          },
        ],
      };
    }

    const periods = forecastData.properties?.periods || [];
    if (periods.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: "No forecast periods available",
          },
        ],
      };
    }

    // Format forecast periods
    const formattedForecast = periods.map((period: ForecastPeriod) =>
      [
        `${period.name || "Unknown"}:`,
        `Temperature: ${period.temperature || "Unknown"}°${period.temperatureUnit || "F"}`,
        `Wind: ${period.windSpeed || "Unknown"} ${period.windDirection || ""}`,
        `${period.shortForecast || "No forecast available"}`,
        "---",
      ].join("\n"),
    );

    const forecastText = `Forecast for ${latitude}, ${longitude}:\n\n${formattedForecast.join("\n")}`;

    return {
      content: [
        {
          type: "text",
          text: forecastText,
        },
      ],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Weather MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});