import { readConfig, setUser } from "./config.js";
import { registerCommand, runCommand, handlerLogin, CommandsRegistry, handlerRegister, handlerReset, handlerUsers, handlerAgg, handlerAddFeed, handlerFeeds, handlerFollowing, handlerFollow, middlewareLoggedIn, handlerUnfollow, handlerBrowse } from "./commands.js";


async function main() {
   const args = process.argv.slice(2);
    if (args.length === 0) {
    console.error("Error: no command provided");
    process.exit(1);
  }

    const [cmdName, ...cmdArgs] = args;
    const registry: CommandsRegistry = {};
    registerCommand(registry, "login", handlerLogin);
    registerCommand(registry, "register", handlerRegister);
    registerCommand(registry, "reset", handlerReset);
    registerCommand(registry, "users", handlerUsers);
    registerCommand(registry, "agg", handlerAgg);
    registerCommand(registry, "feeds", handlerFeeds);
    registerCommand(registry, "addfeed",    middlewareLoggedIn(handlerAddFeed));
    registerCommand(registry, "follow",     middlewareLoggedIn(handlerFollow));
    registerCommand(registry, "following",  middlewareLoggedIn(handlerFollowing));
    registerCommand(registry, "unfollow", middlewareLoggedIn(handlerUnfollow));
    registerCommand(registry, "browse", middlewareLoggedIn(handlerBrowse));
    
    try {
        await runCommand(registry, cmdName, ...cmdArgs);
    } catch (err) {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
    }

    process.exit(0);
}

main();