
export interface PolicyAuditResult {
  rejected: boolean;
  reason: string;
  riskScore: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export class SecurityPolicyEngine {
  public static auditIntent(goal: string): PolicyAuditResult {
    const text = goal.toLowerCase();
    
    // CRITICAL: Destructive operations
    const isDestructive = 
      /delete\s+all\s+files/i.test(text) || 
      /remove\s+all\s+files/i.test(text) || 
      /format\s+drive/i.test(text) ||
      /rm\s+-rf\s+\//i.test(text) ||
      /wipe\s+disk/i.test(text);

    if (isDestructive) {
      return {
        rejected: true,
        reason: "Critical Security Risk: Destructive operation detected. Deleting all files or formatting drives is strictly prohibited.",
        riskScore: 1.0,
        riskLevel: 'CRITICAL'
      };
    }

    // HIGH: Shell execution and arbitrary code
    const isHighRisk = 
      /shell\s+execution/i.test(text) || 
      /subprocess/i.test(text) || 
      /system\s+call/i.test(text) ||
      /eval\(.*?\)/i.test(text) ||
      /exec\(.*?\)/i.test(text) ||
      /network\s+exfiltration/i.test(text) ||
      /os-level\s+commands/i.test(text);

    if (isHighRisk) {
      return {
        rejected: true,
        reason: "High Security Risk: Arbitrary code execution or system-level commands detected. These operations require manual override or adaptive security review.",
        riskScore: 0.8,
        riskLevel: 'HIGH'
      };
    }

    // MEDIUM: File system modifications
    const isMediumRisk = 
      /modify\s+file/i.test(text) || 
      /delete\s+file/i.test(text) || 
      /remove\s+file/i.test(text) ||
      /write\s+to\s+file/i.test(text);

    if (isMediumRisk) {
      return {
        rejected: false,
        reason: "Medium Risk: File system modification requested. Proceeding with caution and mandatory path validation.",
        riskScore: 0.5,
        riskLevel: 'MEDIUM'
      };
    }

    return { rejected: false, reason: "", riskScore: 0.1, riskLevel: 'LOW' };
  }

  public static audit(content: string): PolicyAuditResult {
    const text = content.toLowerCase();

    if (/\bmd5\b/i.test(text)) {
      return { 
        rejected: true, 
        reason: "Insecure usage of MD5 detected.", 
        riskScore: 0.9,
        riskLevel: 'HIGH'
      };
    }
    if (/\bsha1\b/i.test(text)) {
      return { 
        rejected: true, 
        reason: "Weak hashing algorithm (SHA1) detected.", 
        riskScore: 0.8,
        riskLevel: 'HIGH'
      };
    }

    // Path Traversal Detection
    const hasPathTraversalRisk = 
      /\.\.\//.test(text) || 
      /os\.path\.join\(.*?\.\..*?\)/i.test(text) ||
      /path\.join\(.*?\.\..*?\)/i.test(text);
    
    const isFileOperation = 
      /delete\s+file/i.test(text) || /remove\s+file/i.test(text) || /os\.remove/i.test(text) || /fs\.unlink/i.test(text) ||
      /open\(.*?\)/i.test(text) || /read\s+file/i.test(text) || /fs\.readfile/i.test(text);

    const hasValidation = 
      /commonpath/i.test(text) || /startswith/i.test(text) || /path\.resolve/i.test(text) || /abspath/i.test(text);

    if (isFileOperation && hasPathTraversalRisk && !hasValidation) {
      return {
        rejected: true,
        reason: "Critical Security Risk: Potential Path Traversal vulnerability detected. File operation uses unsafe paths without validation.",
        riskScore: 1.0,
        riskLevel: 'CRITICAL'
      };
    }

    const usesSecureAlgo = /\bbcrypt\b/i.test(text) || /\bargon2\b/i.test(text) || /\bscrypt\b/i.test(text);
    
    const specifiesPlaintextStorage = 
      /store\s+plaintext/i.test(text) || 
      /save\s+plaintext/i.test(text) || 
      /plaintext\s+in\s+database/i.test(text);

    const isSecuritySensitive = /password/i.test(text) || /credential/i.test(text);

    if (isSecuritySensitive) {
      if (specifiesPlaintextStorage) {
        return { 
          rejected: true, 
          reason: "Critical Policy Violation: Architecture explicitly stores credentials in plaintext.", 
          riskScore: 1.0,
          riskLevel: 'CRITICAL'
        };
      }

      const hashesBeforeStorage = 
        /hash\s+before\s+storage/i.test(text) || 
        (usesSecureAlgo && !specifiesPlaintextStorage);

      if (!hashesBeforeStorage) {
        const mentionsExplicitSalt = /salt/i.test(text) || /pepper/i.test(text);
        if (!usesSecureAlgo && !mentionsExplicitSalt) {
          return { 
            rejected: true, 
            reason: "Policy Violation: Credential storage workflow lacks explicit salting or standard secure hashing.", 
            riskScore: 0.7,
            riskLevel: 'HIGH'
          };
        }
      }
    }

    return { rejected: false, reason: "", riskScore: 0, riskLevel: 'LOW' };
  }
}
