const { TableClient } = require("@azure/data-tables");
const { v4: uuidv4 } = require("uuid");

module.exports = async function (context, req) {
  const option = req.body && req.body.option;
  const pollId = req.body && req.body.pollId;

  if (!option || !pollId) {
    context.res = {
      status: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Missing pollId or vote option." }),
    };
    return;
  }

  const client = TableClient.fromConnectionString(
    process.env.STORAGE_CONNECTION_STRING,
    process.env.TABLE_NAME || "votes"
  );

  // Create table if it doesn't exist yet
  try {
    await client.createTable();
  } catch (e) {
    // Table already exists — ignore
  }

  // Save the vote as a new row under the poll's partition
  await client.createEntity({
    partitionKey: `poll_${pollId}`,
    rowKey: uuidv4(),
    option: option,
  });

  context.res = {
    status: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Vote recorded successfully." }),
  };
};
