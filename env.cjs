const fs = require("node:fs"),
  crypto = require("node:crypto");
for (const side of ["client", "server"]) {
  const file = side + "/.env";
  if (!fs.existsSync(file))
    fs.writeFileSync(
      file,
      fs
        .readFileSync(file + ".example", "utf8")
        .replace(
          "JWT_SECRET=",
          "JWT_SECRET=" + crypto.randomBytes(48).toString("hex"),
        )
        .replace(
          "ENCRYPTION_KEY=",
          "ENCRYPTION_KEY=" + crypto.randomBytes(32).toString("hex"),
        ),
      { flag: "wx" },
    );
}
if (!fs.existsSync("packback.db"))
  fs.closeSync(fs.openSync("packback.db", "wx"));
