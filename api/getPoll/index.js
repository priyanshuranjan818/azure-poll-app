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

  try {
    const meta = await client.getEntity(`poll_${pollId}`, "__meta__");
    context.res = {
      status: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pollId,
        question: meta.question,
        options: JSON.parse(meta.options),
        createdAt: meta.createdAt,
      }),
    };
  } catch (e) {
    context.res = {
      status: 404,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Poll not found." }),
    };
  }
};
