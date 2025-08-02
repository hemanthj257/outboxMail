import { Account, IAccount } from '../models/accounts';
 
// Save a refresh token
export const saveRefreshToken = async (email: string, refreshToken: string, name?: string, googleId?: string): Promise<void> => {
    try {
        await Account.findOneAndUpdate(
            { email: email.toLowerCase() },
            { 
                refreshToken,
                name,
                googleId,
                updatedAt: new Date()
            },
            { 
                upsert: true, // Create if doesn't exist
                new: true 
            }
        );
        console.log(`✅ Refresh token saved for ${email}`);
    } catch (error) {
        console.error(`❌ Error saving refresh token for ${email}:`, error);
        throw error;
    }
};

// Get a refresh token
export const getRefreshToken = async (email: string): Promise<string | null> => {
    try {
        const account = await Account.findOne({ email: email.toLowerCase() });
        return account ? account.refreshToken : null;
    } catch (error) {
        console.error(`❌ Error getting refresh token for ${email}:`, error);
        return null;
    }
};

// Read all accounts
export const readAccounts = async (): Promise<Array<{ email: string; name?: string; createdAt: Date }>> => {
    try {
        const accounts = await Account.find({}, 'email name createdAt').sort({ createdAt: -1 });
        return accounts.map(acc => ({
            email: acc.email,
            name: acc.name,
            createdAt: acc.createdAt
        }));
    } catch (error) {
        console.error('❌ Error reading accounts:', error);
        return [];
    }
};

// Remove an account
export const removeAccount = async (email: string): Promise<void> => {
    try {
        await Account.findOneAndDelete({ email: email.toLowerCase() });
        console.log(`✅ Account ${email} removed successfully`);
    } catch (error) {
        console.error(`❌ Error removing account ${email}:`, error);
        throw error;
    }
};

// Get account by email (full details)
export const getAccount = async (email: string): Promise<IAccount | null> => {
    try {
        return await Account.findOne({ email: email.toLowerCase() });
    } catch (error) {
        console.error(`❌ Error getting account ${email}:`, error);
        return null;
    }
};

// Get total accounts count
export const getAccountsCount = async (): Promise<number> => {
    try {
        return await Account.countDocuments();
    } catch (error) {
        console.error('❌ Error getting accounts count:', error);
        return 0;
    }
};