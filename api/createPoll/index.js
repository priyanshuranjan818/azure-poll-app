const { TableClient } = require("@azure/data-tables");
const { v4: uuidv4 } = require("uuid");

module.exports = async function (context, req) {
  const question = req.body && req.body.question;
  const options = req.body && req.body.options;

  if (!question || !options || !Array.isArray(options) || options.length < 2) {
    context.res = {
      status: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Please provide a question and at least 2 options." }),
    };
    return;
  }

  if (options.length > 10) {
    context.res = {
      status: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Maximum 10 options allowed." }),
    };
    return;
  }

  const pollId = uuidv4().slice(0, 8);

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

  // Save the poll metadata as a special row
  await client.createEntity({
    partitionKey: `poll_${pollId}`,
    rowKey: "__meta__",
    question: question,
    options: JSON.stringify(options),
    createdAt: new Date().toISOString(),
  });

  context.res = {
    status: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pollId, question, options }),
  };
};
