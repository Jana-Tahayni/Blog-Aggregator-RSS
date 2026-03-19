import fs from "fs";
import os from "os";
import path from "path";

export type Config = {
  dbUrl: string;                    
  currentUserName?: string;         
};

function getConfigFilePath(): string {
  return path.join(os.homedir(), ".gatorconfig.json");
}

function validateConfig(rawConfig: any): Config {
  if (typeof rawConfig.db_url !== "string") {
    throw new Error("Invalid config: missing db_url");
  }
  return {
    dbUrl: rawConfig.db_url,
    currentUserName: rawConfig.current_user_name,
  };
}

function writeConfig(cfg: Config): void {
  const raw = {
    db_url: cfg.dbUrl,
    current_user_name: cfg.currentUserName,
  };
  fs.writeFileSync(getConfigFilePath(), JSON.stringify(raw, null, 2));
}

export function readConfig(): Config {
  const filePath = getConfigFilePath();
  const fileContent = fs.readFileSync(filePath, "utf-8");
  const rawConfig = JSON.parse(fileContent);
  return validateConfig(rawConfig);
}

export function setUser(username: string): void {
  const cfg = readConfig();       
  cfg.currentUserName = username; 
  writeConfig(cfg);              
}