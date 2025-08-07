import {Router, Response, Request, NextFunction} from 'express';
import { SessionData } from 'express-session';
import {fetchHistory} from '../services/imap/fetchHistory';
import { monitoringMode, monitoringStatus } from '../services/imap/fetchNew';
import { readAccounts } from '../utils/tokenStorage';
import { removeAccount } from '../utils/tokenStorage';
import { indexEmailToES } from '../services/elasticSearch/elastic.indexer';
import { esClient } from '../services/elasticSearch/elastic.client';
import { suggestReply } from '../RAG/ollama/ollama.suggestReply';

const mailRouter = Router();

const checkAuth = (req: Request, res: Response, next: NextFunction) => {
    if (req.isAuthenticated()) {
        return next();
    }
    res.status(401).json({
        message: 'log in to access IMAP'
    });
};


// 2️⃣ Paginated Mail Fetch with optional label
mailRouter.get("/mails", checkAuth, async (req, res) => {
  try {
    const accounts = await readAccounts();
    const requestedAccount = req.query.account?.toString().toLowerCase();
    const allEmails = requestedAccount ? [requestedAccount] : accounts.map((acc) => acc.email.toLowerCase());

    const folder = req.query.folder?.toString().toUpperCase() || "INBOX"; 
    const label = req.query.label?.toString();
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;

    const from = (page - 1) * limit;

    if (!req.session.bootstrapped) {
      console.log("🔁 Bootstrapping session...");
      for (const acc of accounts) {
        const emails = await fetchHistory(acc.email, folder); // fetch last 30 days
        for (const email of emails) {
          await indexEmailToES({ ...email, folder }, acc.email); // skip if already exists
        }
        await monitoringMode(acc.email, folder); // start IDLE mode for real-time updates
      }
      req.session.bootstrapped = true; // ✅ mark as done
    }

    const must: any[] = [];

    if (allEmails.length > 0) {
      must.push({ terms: { "account.keyword": allEmails } }); 
    }

    if (folder) {
      must.push({ term: { "folder.keyword": folder } }); 
    }

    if (label) {
      must.push({ term: { "label.keyword": label } }); 
    }

    const result = await esClient.search({
      index: "emails",
      from,
      size: limit,
      sort: [{ date: { order: "desc" } }],
      query: { bool: { must } }
    });

    const emails = result.hits.hits.map((hit) => ({
      id: hit._id,
      ...(hit._source as Record<string, any>)
    }));

    res.json({
      emails,
      page,
      limit,
      total: result.hits.total
    });

  } catch (err) {
    console.error("/api/mails error:", err);
    res.status(500).json({ error: "Failed to fetch emails" });
  }
});

// SEARCH EMAILS
mailRouter.get('/search', checkAuth, async (req: Request, res: Response) => {
    try{
        const query = req.query.q?.toString() || ""
        const folder = req.query.folder?.toString() || "INBOX"
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const accountFilter = req.query.account?.toString(); // Optional account filter

        const from = (page-1) * limit;

        if(!query.trim()) {
            return res.status(400).json({
                message : "search query cannot be empty"
            })
        }

        // Get accounts to search
        const accounts = await readAccounts();
        const accountEmails = accountFilter 
            ? [accountFilter] 
            : accounts.map(acc => acc.email);

        const response = await esClient.search({
            index : 'emails',
            from,
            size : limit,
            sort : [{
                date : {order : "desc"}
            }],
            query :{
                bool : {
                    must : [
                        {
                            multi_match : {
                                query, 
                                fields : ["subject", "body_text", "from_name", "from_address", "label"]
                            }
                        },
                        {
                            terms : {
                                account : accountEmails
                            }
                        },
                        {
                            match : {
                                folder
                            }
                        }
                    ]
                }
            }
        })

        const results = response.hits.hits.map( (hit) => ({
            id : hit._id,
            ...(hit._source as Record<string, any>),
            score: hit._score
        }))

        const total = typeof response.hits.total === 'number' 
            ? response.hits.total 
            : response.hits.total?.value || 0;

        res.json({
            results,
            page,
            limit,
            total,
            query,
            accounts: accountEmails
        })

    } catch(err){
        console.error(" /api/search error", err)
        res.status(500).json({
            error : "/api/search error"
        })
    }
})

// GET SINGLE EMAIL BY ID
mailRouter.get('/email/:emailId', checkAuth, async (req: Request, res: Response) => {
    try {
        const emailId = req.params.emailId;
        
        const result = await esClient.get({
            index: 'emails',
            id: emailId
        });

        // Verify the email belongs to user's accounts
        const accounts = await readAccounts();
        const accountEmails = accounts.map(acc => acc.email);
        const emailAccount = (result._source as any).account;
        
        if (!accountEmails.includes(emailAccount)) {
            return res.status(403).json({
                message: 'Access denied: Email not found or not owned by user'
            });
        }

        res.json({
            id: result._id,
            ...(result._source as Record<string, any>)
        });
    } catch (error) {
        if (error && typeof error === 'object' && 'meta' in error && (error.meta as { statusCode?: number })?.statusCode === 404) {
            return res.status(404).json({
                message: 'Email not found'
            });
        }
        console.error('Error fetching email:', error);
        res.status(500).json({
            error: 'Failed to fetch email'
        });
    }
});

mailRouter.get('/accounts/status', checkAuth, async (req, res) => {
  try {
    const accounts = await readAccounts(); // from MongoDB

    const accountsWithInfo = await Promise.all(
      accounts.map(async (acc) => {
        // 📨 Get email count for each account
        const result = await esClient.count({
          index: 'emails',
          query: {
            term: {
              'account.keyword': acc.email.toLowerCase()
            }
          }
        });

        return {
          email: acc.email,
          name: acc.name,
          emailCount: result.count,
          monitoring: !!monitoringStatus[acc.email],
          createdAt: acc.createdAt
        };
      })
    );

    res.json({
      total: accounts.length,
      accounts: accountsWithInfo
    });
  } catch (err) {
    console.error('❌ Error in /accounts/status:', err);
    res.status(500).json({ error: 'Failed to load account status' });
  }
});

// DELETE ACCOUNT
mailRouter.delete('/remove', checkAuth, async (req: Request, res: Response) => {
    const email = (req.user as any)?.email

    if(!email){
        return res.status(400).json({
            message: 'no email id found in session'
        })
    }

    try{
        await removeAccount(email);
        res.json({
            message : `Account with email id ${email} removed`
        })
    } catch (err) {
        console.error('error removing account : ',err)
        res.status(500).json({
            message : 'failed to remove account'
        })
    }
})

mailRouter.post('/email/:emailId/suggest-reply', checkAuth, async( req: Request, res: Response) => {
  try{
    const emailId = req.params.emailId
    
    const emailDoc = await esClient.get({
      index : 'emails',
      id : emailId
    })

    if(!emailDoc._source){
      return res.status(400).json({ message : 'Email not found'})
    }

    const emailBody = (emailDoc._source as any).body_text
    if(!emailBody){
      return res.status(400).json({ message : 'email has no body content'})
    }

    console.log(`generating reply for email id ${emailId}`)

    const suggestion = await suggestReply(emailBody) 
    res.json({suggestion})
  
  } catch(err) {
    console.error('Error in /suggest-reply', err)
    res.status(500).json({
      error : 'failed to generate suggestion'
    })
  }
})

export default mailRouter;