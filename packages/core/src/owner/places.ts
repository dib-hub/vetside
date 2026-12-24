// ISO 3166 codes. The rules engine reads the pet's region from these.
export const COUNTRIES = [
  "US", "CA", "GB", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
];

const list = (country: string, text: string) =>
  text.split(",").map((pair) => {
    const [code, name] = pair.trim().split(":");
    return { code: `${country}-${code}`, name };
  });

export const REGIONS: Record<string, { code: string; name: string }[]> = {
  US: list("US", "AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,DC:District of Columbia,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming"),
  CA: list("CA", "AB:Alberta,BC:British Columbia,MB:Manitoba,NB:New Brunswick,NL:Newfoundland and Labrador,NT:Northwest Territories,NS:Nova Scotia,NU:Nunavut,ON:Ontario,PE:Prince Edward Island,QC:Quebec,SK:Saskatchewan,YT:Yukon"),
  GB: list("GB", "ENG:England,SCT:Scotland,WLS:Wales,NIR:Northern Ireland"),
};

// Suggestions only: owners can type any breed.
export const BREEDS: Partial<Record<string, string[]>> = {
  dog: ["Mixed breed", "Labrador Retriever", "Golden Retriever", "German Shepherd", "French Bulldog", "Bulldog", "Poodle", "Beagle", "Rottweiler", "Dachshund", "Corgi", "Australian Shepherd", "Yorkshire Terrier", "Boxer", "Cavalier King Charles Spaniel", "Doberman", "Miniature Schnauzer", "Shih Tzu", "Boston Terrier", "Pomeranian", "Havanese", "Border Collie", "Chihuahua", "Pug", "Siberian Husky", "Great Dane", "Cocker Spaniel", "Greyhound", "Jack Russell Terrier", "Maltese"],
  cat: ["Domestic Shorthair", "Domestic Longhair", "Maine Coon", "Ragdoll", "Siamese", "Persian", "Bengal", "British Shorthair", "Abyssinian", "Sphynx", "Scottish Fold", "Russian Blue", "Birman", "Burmese", "Norwegian Forest Cat"],
  rabbit: ["Mixed breed", "Holland Lop", "Netherland Dwarf", "Lionhead", "Mini Rex", "Flemish Giant", "Dutch", "English Angora"],
  bird: ["Budgerigar", "Cockatiel", "African Grey", "Conure", "Lovebird", "Canary", "Finch", "Macaw", "Cockatoo", "Chicken"],
  reptile: ["Bearded Dragon", "Leopard Gecko", "Crested Gecko", "Corn Snake", "Ball Python", "Red-eared Slider", "Box Turtle", "Green Iguana"],
  small_mammal: ["Guinea Pig", "Hamster", "Gerbil", "Rat", "Mouse", "Chinchilla", "Ferret", "Hedgehog"],
};
