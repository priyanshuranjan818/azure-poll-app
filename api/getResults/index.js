const { TableClient } = require("@azure/data-tables");

module.exports = async function (context, req) {
  const pollId = req.query.pollId;

  if (!pollId) {
    context.res = {
      status: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Missing pollId parameter." }),
    };
    return;
  }

  const client = TableClient.fromConnectionString(
    process.env.STORAGE_CONNECTION_STRING,
    process.env.TABLE_NAME || "votes"
  );

  const counts = {};

  // Query only the rows belonging to this specific poll
  const partitionFilter = `PartitionKey eq 'poll_${pollId}'`;
  for await (const entity of client.listEntities({
    queryOptions: { filter: partitionFilter },
  })) {
    // Skip the metadata row
    if (entity.rowKey === "__meta__") continue;
    const opt = entity.option;
    counts[opt] = (counts[opt] || 0) + 1;
  }

  context.res = {
    status: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(counts),
  };
};
