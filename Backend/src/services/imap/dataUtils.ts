interface Address {
    name?: string;
    address?: string;
}

export interface Emaildata{
    uid : number;
    date : Date | undefined;
    subject : string | undefined;
    from : Address[] | undefined;
    to : Address[]  | undefined;
    cc : Address[] | undefined;
    bcc : Address[] | undefined;
    body : {
        text : string | undefined;
        html : string | undefined;
    },
    label : string | undefined;
    account : string | undefined;
    size : number | string | undefined;
}

export function extractor(addresses?: {name?: string; address?: string}[]): Address[] | undefined {
    if(!addresses) return undefined;
    return addresses
        .filter(addr => addr?.address)
        .map(addr => ({name: addr.name, address: addr.address}))
}