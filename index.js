import express from "express";
import axios from "axios";
import pg from "pg";
import dotenv from "dotenv";


const app = express();
dotenv.config();
const db = new pg.Client({
    user: process.env.PG_USER,

    host: process.env.PG_HOST,
    password: process.env.PG_PASSWORD,
    database: process.env.PG_DATABASE,
    port: process.env.PG_PORT
})
db.connect();

let id = 1
let slug1 = "" 

let add = []
async function collector(order) {
    let main = []
    if (order == " ") {
        try{
             let res = await db.query("select * from books");
        let result = res.rows

        let res2 = await db.query("select * from booksreview")
        let result2 = res2.rows

        for (let i = 0; i < result.length; i++) {
            let id = result[i].book_id;
            let wanted = result2.find((j) => j.book_id == id)

            let obj = {
                book_id: result[i].book_id,
                cover_id: (result[i].cover_id),
                name: result[i].name,
                slug: result[i].slug,
                about: result[i].about,
                review_id: wanted.review_id,
                rating: wanted.rating,
                review_date: wanted.review_date

            }
            main.push(obj)


        }

        return main
        }catch(err){
            console.log(err)
        }
       
    } else {

        if (order == "date") {
            try{
            let ans1 = await db.query('SELECT books.book_id,books.cover_id,books.name,books.slug,books.about,booksreview.review_id,booksreview.rating,booksreview.review_date FROM books JOIN booksreview ON books.cover_id = booksreview.cover_id ORDER BY booksreview.review_date DESC;')
            main = ans1.rows
            }catch(err){
                console.log(err);
            }
        } else if (order == "rateing") {
            let ans2 = await db.query('SELECT books.book_id, books.cover_id, books.name, books.slug, books.about, booksreview.review_id, booksreview.rating, booksreview.review_date FROM books JOIN booksreview ON books.book_id = booksreview.book_id ORDER BY booksreview.rating DESC;')
            main = ans2.rows;
            console.log(main)
        } else {
            let ans3 = await db.query('SELECT books.book_id,books.cover_id,books.name,books.slug,books.about,booksreview.review_id,booksreview.rating,booksreview.review_date FROM books JOIN booksreview ON books.cover_id = booksreview.cover_id ORDER BY books.name ;')
            main = ans3.rows

        }

    }



    return main


}

async function views(slug) {
    try{
      let res = await db.query('select cover_id from books where slug=($1)', [slug]);
    let result = res.rows[0].cover_id
    console.log(result)

    let result2 = await db.query('SELECT books.book_id, books.cover_id,books.name,books.slug,books.about, booksreview.review,booksreview.rating,booksreview.review_date FROM books  JOIN booksreview ON books.cover_id=booksreview.cover_id WHERE books.cover_id = $1', [result])
    console.log(result2.rows);
    let result3 = result2.rows;

    let res2 = await axios.get(`https://openlibrary.org/api/books?bibkeys=ISBN:${result}&format=json&jscmd=data`);

    let ans = res2.data;
    let obj = ans[`ISBN:${result}`]?.authors?.[0]?.name || add[0].authorname;

    let publishdate = ans[`ISBN:${result}`]?.publish_date || add[0].publishdate;
    console.log(obj);
    return { result3, obj, publishdate }  
    }catch(err){
        console.log(err);
    }
}

async function searching(name) {
    let searched = []
    let result = []
    if (Number.isInteger(name)) {
        let isbn = name.toString();
        let res1 = await db.query(
            "SELECT * FROM books WHERE cover_id ILIKE '%' || $1 || '%'", [isbn]);
        result = res1.rows;


    } else {
        let name1 = name;

        let res2 = await db.query("SELECT * FROM books WHERE name ILIKE '%' || $1 || '%'", [name1]);
        result = res2.rows;

        console.log(result)
    }
    for (let i = 0; i < result.length; i++) {
        let id = result[0].book_id;

        let res = await db.query("SELECT books.book_id, books.cover_id,books.name,books.slug,books.about, booksreview.review,booksreview.rating,booksreview.review_date FROM books  JOIN booksreview ON books.book_id=booksreview.book_id WHERE books.book_id = $1", [id]);
        searched.push(res.rows[0]);





    }
    console.log(searched);
    return (searched);


}
function createSlug(text) {
    return text
        .toLowerCase()                // Convert to lowercase
        .trim()                       // Remove leading/trailing spaces
        .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
        .replace(/\s+/g, '-')         // Replace spaces with hyphens
        .replace(/-+/g, '-');
}



app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static("public"));

app.get("/", async (req, res) => {
    let order=req.query.picker;
    console.log(order);
    let result = await collector(order)

    res.render("index.ejs", { result: result });

})
app.get("/views/:slug", async (req, res) => {
    slug1 = req.params.slug
    console.log(slug1);
    try{
         let { result3, obj, publishdate } = await views(slug1);
    let list = []
    res.render("content.ejs", { result: result3[0], obj: obj, publishdate: publishdate, list: list });
    }catch(err){
        console.log(err);
    }
   
})
app.post("/updted_content", async (req, res) => {
    let id = req.body.id;
    let newcontent = req.body.content
    try{
      let update = await db.query("update booksreview set review=($1) where book_id=($2) ", [newcontent, id]);
    res.redirect(`/views/${slug1}`);  
    }catch(err){
        console.log(err);
    }
    

})

app.post("/search", async (req, res) => {
    let search = req.body.search;

    console.log(search);
    try{
         let searched = await searching(search)
    res.render("index.ejs", { result: searched, result2: search });
    }catch(err){
        console.log(err);
    }
   
})

app.get("/add", (req, res) => {
    let result = [];

    // the list add is serving the content page which is global one where the elemts are pushed from /fetchitem 
    res.render("content.ejs", { result: result, list: add })
})


app.post("/fetchitem", async (req, res) => {

    let id = req.body.searchitem
    try{
           let result = await fetch(`https://openlibrary.org/search.json?q=${id}&limit=3`);
    let data = await result.json()
    let author_name = data.docs[0].author_name[0];
    let isbn = data.docs[0].cover_i
    let title = data.docs[0].title
    let publishdate = data.docs[0].first_publish_year;
    let slug = await createSlug(title)
    let obj = {
        authorname: author_name,
        cover_id: isbn,
        title: title,
        slug1: slug,
        publishdate: publishdate



    }
    add = []
    add.push(obj);
    console.log(add)
    res.redirect("/add")
    }catch(err){
        console.log(err);
    }
 



})

app.post("/updatethis", async (req, res) => {

    let title = req.body.title;
    let slug = req.body.slug;
    let cover_id = req.body.cover_id
    console.log(slug);
    let review = req.body.review;
    let about = req.body.about;
    let rate = req.body.rate;
try{
     let res1 = await db.query('INSERT INTO books (cover_id, name, slug, about) values($1,$2,$3,$4) returning book_id', [cover_id, title, slug, about]);

    let id = res1.rows[0].book_id;
    console.log(id);
    let res2 = await db.query(
        'INSERT INTO booksreview (book_id, cover_id, review, rating) VALUES ($1, $2, $3, $4)',
        [id, cover_id, review, rate]
    );

    res.redirect("/");
}catch(err){
    console.log(err)
}
   
})

app.listen(3000, () => console.log("server run in 3000"));
