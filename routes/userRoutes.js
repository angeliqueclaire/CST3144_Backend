var express = require('express');

module.exports = function(db) {
    var api = express.Router();

    api.get("/lessons", async function(request, response) {
        try {
            var lessons = await db.collection("lesson").find().toArray();
            response.json(lessons);
        } catch(error) {
            console.log(error);
            response.status(500).json("Could not retrieve lessons");
        }
    });

    api.get("/teachers", async function(request, response) {
        try {
            var teachers = await db.collection("teacher").find().toArray();
            response.json(teachers);
        } catch(error) {
            console.log(error);
            response.status(500).json("Could not retrieve teachers");
        }
    });

    api.get("/lessons/:id", async function(request, response) {
        try {
            var lessonId = Number(request.params.id);
            var lesson = await db.collection("lesson").findOne(
                {id: lessonId}
            );
            
            if(!lesson) {
                return response.status(404).json({
                    message: "Lesson not found"
                });
            }
            response.json(lesson);
        } catch(error) {
            console.log(error);
            response.status(500).json("Could not retrieve lesson");
        }
    }),

    api.get("/orders", async function(request, response) {
        try {
            var orders = await db.collection("order").find().toArray();
            response.json(orders);
        } catch(err) {
            console.log(err);
            response.status(500).json("Could not retrieve orders")
        }
    })

    api.get("/search", async function(request,response) {
        try {
            var query = request.query.q;

            var lessons = await db.collection("lesson").find().toArray();
            var teachers = await db.collection("teacher").find().toArray();

            var selectTeacher = teachers.find(function(teacher) {
                var fullname = teacher.firstname + " " + teacher.lastname;
                return fullname.toLowerCase().includes(query.toLowerCase());
            });

            var filteredLessons;

            if(query === "") {
                return response.json(lessons);
            }

            if (selectTeacher) {
                filteredLessons = lessons.filter(function(lesson) {
                    return selectTeacher.lessons.includes(lesson.class);
                });
            } else {
                filteredLessons = lessons.filter(function(lesson) {
                    return lesson.class.toLowerCase().includes(query.toLowerCase()) ||
                            lesson.location.toLowerCase().includes(query.toLowerCase()) ||
                            lesson.price.toString().includes(query) ||
                            lesson.availableInventory.toString().includes(query) ||
                            (lesson.teachers && lesson.teachers.toLowerCase().includes(query.toLowerCase()));
                });
            }
            response.json(filteredLessons);
        
        } catch(err) {
            console.log(err);
            response.status(500).json("Search failed");
        }
    })

    api.post("/orders", async function(request, response) {
        var body = request.body;
        var classes = [];

        var order = {
            Name: body.firstName + ' ' + body.lastName,
            phone: body.phone,
            postalCode: body.postalCode,
            classes: classes,
            lessonIDs: body.lessonIDs,
            numOfSpaces: body.numOfSpaces
        }   

        try {

            for(var x = 0; x < body.lessonIDs.length; x++){
                var mongoId = await db.collection("lesson").findOne({
                    id: body.lessonIDs[x]
                });

                if (!mongoId) {
                    return response.status(404).json({
                        message: "Lesson not found"
                    });
                }

                if (mongoId.availableInventory < body.numOfSpaces[x]) {
                    return response.status(400).json({
                        message: "No available spaces"
                    });
                }
                classes.push(mongoId.class);
            }


            await db.collection("order").insertOne(order);

            console.log("Order received");
            console.log("Name:", body.firstName + " " + body.lastName);
            console.log("Phone:", body.phone);
            console.log("Postal code:", body.postalCode);
            console.log("class:", classes);
            console.log("Lesson IDs:", body.lessonIDs);
            console.log("Number of Spaces:", body.numOfSpaces);
            
            for(var x = 0; x < body.lessonIDs.length; x++) {
                var mongoID = await db.collection("lesson").findOne({
                    id: body.lessonIDs[x]
                });


                await db.collection("lesson").updateOne(
                    {id: body.lessonIDs[x]},
                    {$set: {
                        availableInventory: mongoID.availableInventory - body.numOfSpaces[x]
                    }}
                );
            }
            response.json({ message: "Order received" });
            
        } catch (error) {
            console.error(error);
            response.status(500).json({
                message: "Saving order failed"
            });
        }
    });

    api.put("/lessons/:id", async function(request, response) {
        var lessonId = Number(request.params.id);
        var body = request.body;

        try {
                
            var idExist = await db.collection("lesson").findOne({id: lessonId});
            
            if(!idExist) {
                return response.status(404).json(
                    {message: "Lesson not found"}
                );
            }

            await db.collection("lesson").updateOne(
                {id: lessonId},
                {$set: body}
            );

            response.status(200).json(
                {message: "Lesson updated Successfully"}
            );

        } catch (error) {
            console.error("PUT ERROR:", error);
            response.status(500).json("Update failed");
        }
    });
    return api;
}
