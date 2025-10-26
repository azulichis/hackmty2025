import { type NextRequest, NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import path from "path"

const execAsync = promisify(exec)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      airline,
      flight_type,
      dest_country,
      ean,
      gross_weight_g,
      seal,
      clean,
      label,
      station = "STATION-001",
      operator_id = "OPERATOR",
    } = body

    // Validate required fields
    if (!airline || !flight_type || !dest_country || !ean || !gross_weight_g || !seal || !clean || !label) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields",
          required: ["airline", "flight_type", "dest_country", "ean", "gross_weight_g", "seal", "clean", "label"],
        },
        { status: 400 },
      )
    }

    // Get the absolute path to the decision engine script
    const scriptPath = path.join(process.cwd(), "scripts", "decision_engine.py")

    // Call the Python decision engine
    const command = `python3 "${scriptPath}" one \
      --airline "${airline}" \
      --flight_type "${flight_type}" \
      --dest_country "${dest_country}" \
      --ean "${ean}" \
      --gross_weight_g ${gross_weight_g} \
      --seal "${seal}" \
      --clean "${clean}" \
      --label "${label}" \
      --station "${station}" \
      --operator_id "${operator_id}"`

    console.log("[v0] Executing decision engine:", command)

    const { stdout, stderr } = await execAsync(command, {
      env: {
        ...process.env,
        MONGO_URI: process.env.MONGODB_URI,
        DB_NAME: process.env.DB_NAME || "gategroup_bottles",
      },
    })

    if (stderr) {
      console.error("[v0] Decision engine stderr:", stderr)
    }

    console.log("[v0] Decision engine stdout:", stdout)

    // Parse the output from the Python script
    const lines = stdout.trim().split("\n")
    const recommendedLine = lines.find((l) => l.startsWith("Recommended:"))
    const ruleLine = lines.find((l) => l.startsWith("Rule:"))

    const recommended = recommendedLine?.split(":")[1]?.trim()
    const ruleAndPolicy = ruleLine?.split("Rule:")[1]?.trim()
    const rule = ruleAndPolicy?.split("Policy:")[0]?.trim()
    const policy = ruleAndPolicy?.split("Policy:")[1]?.trim()

    return NextResponse.json({
      success: true,
      decision: {
        recommended,
        rule,
        policy,
        raw_output: stdout,
      },
    })
  } catch (error: any) {
    console.error("[v0] Decision engine error:", error)

    // Check if it's a MongoDB connection error
    if (error.message?.includes("MONGO") || error.message?.includes("connection")) {
      return NextResponse.json(
        {
          success: false,
          error: "MongoDB connection error",
          details: "Please ensure MongoDB is configured correctly in environment variables",
          hint: "Check MONGODB_URI and DB_NAME in your .env.local file",
        },
        { status: 500 },
      )
    }

    // Check if Python script is missing
    if (error.message?.includes("ENOENT") || error.message?.includes("not found")) {
      return NextResponse.json(
        {
          success: false,
          error: "Decision engine script not found",
          details: "Make sure decision_engine.py exists in the scripts folder",
          hint: "Verify that Python 3 is installed and accessible",
        },
        { status: 500 },
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: error.message || "Unknown error",
        details: "An error occurred while processing the decision",
        stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
      },
      { status: 500 },
    )
  }
}
