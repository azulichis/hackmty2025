import clientPromise from "./mongodb"

// Database name - update this to match your MongoDB database
const DB_NAME = "gategroup_bottles"

export async function getDatabase() {
  const client = await clientPromise
  return client.db(DB_NAME)
}

export async function getAirlines() {
  const db = await getDatabase()
  return db.collection("airlines").find({}).toArray()
}

export async function getFlightTypes(airlineId: string) {
  const db = await getDatabase()
  const airline = await db.collection("airlines").findOne({ _id: airlineId })
  return airline?.flight_types || []
}

export async function getPolicies(airlineId: string, flightType: string) {
  const db = await getDatabase()
  const airline = await db.collection("airlines").findOne({ _id: airlineId })
  const flightTypeData = airline?.flight_types?.find((ft: any) => ft.type === flightType)
  return flightTypeData?.policies || {}
}

export async function getBottleCatalog() {
  const db = await getDatabase()
  return db.collection("bottle_catalog").find({}).toArray()
}

export async function getBottleByBarcode(barcode: string) {
  const db = await getDatabase()
  return db.collection("bottle_catalog").findOne({ barcode })
}
